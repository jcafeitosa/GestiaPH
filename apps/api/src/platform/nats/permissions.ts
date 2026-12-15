/**
 * Platform-side enforcement of the runtime NATS descriptor (ADR-026 section 4).
 *
 * The runtime (`apps/agent-runtime/adapters/nats/permissions.ts`) declares, as data, the
 * literal subject grants each organization credential may use. This module is the other
 * half of that contract: it mirrors the descriptor on the platform side and renders the
 * `nats-server` configuration that enforces it — one account per organization, one
 * runtime user holding exactly the descriptor grants, plus a provisioner user per
 * account allowed to administer JetStream inside that account only.
 *
 * Deny by default: unauthenticated connections land on a deny-all `no_auth_user` declared
 * in the top-level authorization (the global account, whose reserved name cannot be
 * declared under `accounts`), so they cannot publish or subscribe anywhere. Inside an
 * organization account, the runtime user's allow lists are the literal descriptor
 * patterns; the account-wide `$JS.API.>` wildcard is granted only to the provisioner,
 * never to runtime.
 *
 * Usernames are unique per organization (runtime and provisioner roles suffixed with the
 * organization id): config-file authentication resolves a connecting user globally, and
 * nats-server rejects a username repeated across accounts.
 *
 * This module is self-contained on purpose: the agent runtime is a standalone Bun project
 * outside the root workspaces, so the API cannot import its adapter. The literal pattern
 * shapes are pinned by unit tests on both sides.
 */

const SAFE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/** Closed list of events the runtime may publish. Must match the runtime adapter list. */
export const AGENT_EVENTS = [
  "session.started",
  "session.finished",
  "message.created",
  "tool.requested",
  "tool.completed",
] as const;

export type AgentEvent = (typeof AGENT_EVENTS)[number];

export class UnsafeSubjectTokenError extends Error {
  readonly field: string;

  constructor(field: string) {
    super(`${field} must be a safe NATS token: letters, digits, hyphen or underscore only`);
    this.name = "UnsafeSubjectTokenError";
    this.field = field;
  }
}

/** Returns the value unchanged when it is a safe token; throws otherwise. */
export function assertSafeToken(value: unknown, field: string): string {
  if (typeof value !== "string" || !SAFE_TOKEN_PATTERN.test(value)) {
    throw new UnsafeSubjectTokenError(field);
  }
  return value;
}

export function isAgentEvent(value: string): value is AgentEvent {
  return (AGENT_EVENTS as readonly string[]).includes(value);
}

export function buildAgentSubject(organizationId: string, event: AgentEvent): string {
  const organization = assertSafeToken(organizationId, "organizationId");
  if (!isAgentEvent(event)) {
    throw new Error(`unknown agent event: ${JSON.stringify(event)}`);
  }
  return `org.${organization}.agents.${event}`;
}

export type PermissionAction = "publish" | "subscribe";

export interface OrganizationPermissions {
  readonly organizationId: string;
  readonly streamName: string;
  readonly defaultAction: "deny";
  readonly publish: { readonly allow: readonly string[] };
  readonly subscribe: { readonly allow: readonly string[] };
}

/** JetStream stream name for one organization. Same validation as the subject builder. */
export function organizationStreamName(organizationId: string): string {
  return `agents-${assertSafeToken(organizationId, "organizationId")}`;
}

/** NATS account that holds one organization's stream, consumers and users. */
export function organizationAccountName(organizationId: string): string {
  return `org-${assertSafeToken(organizationId, "organizationId")}`;
}

/** Role prefix for usernames issued to the agent runtime inside its organization's account. */
export const RUNTIME_USER = "runtime";

/** Role prefix for usernames issued to the platform provisioner inside each organization's account. */
export const PROVISIONER_USER = "provisioner";

/** Username issued to the agent runtime for one organization; unique across accounts. */
export function runtimeUser(organizationId: string): string {
  return `${RUNTIME_USER}-${assertSafeToken(organizationId, "organizationId")}`;
}

/** Username issued to the platform provisioner for one organization; unique across accounts. */
export function provisionerUser(organizationId: string): string {
  return `${PROVISIONER_USER}-${assertSafeToken(organizationId, "organizationId")}`;
}

/**
 * Builds the descriptor for one organization. The id is validated first, so wildcards,
 * dots and spaces never reach an allow pattern.
 *
 * `consumers` lists the durable consumers the runtime credential may read. Each one
 * becomes three literal grants (INFO, NEXT, ACK). No wildcard over consumers is produced.
 */
export function buildOrganizationPermissions(
  organizationId: string,
  consumers: readonly string[] = [],
): OrganizationPermissions {
  const organization = assertSafeToken(organizationId, "organizationId");
  const stream = organizationStreamName(organization);
  const consumerGrants = consumers.flatMap((raw) => {
    const consumer = assertSafeToken(raw, "consumer");
    return [
      `$JS.API.CONSUMER.INFO.${stream}.${consumer}`,
      `$JS.API.CONSUMER.MSG.NEXT.${stream}.${consumer}`,
      `$JS.ACK.${stream}.${consumer}.>`,
    ];
  });

  const publish = Object.freeze([
    ...AGENT_EVENTS.map((event) => `org.${organization}.agents.${event}`),
    `_INBOX.${organization}.>`,
    `$JS.API.STREAM.INFO.${stream}`,
    ...consumerGrants,
  ]);
  const subscribe = Object.freeze([`_INBOX.${organization}.>`]);

  return Object.freeze({
    organizationId: organization,
    streamName: stream,
    defaultAction: "deny" as const,
    publish: Object.freeze({ allow: publish }),
    subscribe: Object.freeze({ allow: subscribe }),
  });
}

function hasEmptyToken(tokens: readonly string[]): boolean {
  return tokens.some((token) => token.length === 0);
}

/** True when a literal subject (no wildcards) is matched by an allow pattern. */
function matchesPattern(pattern: string[], subject: string[]): boolean {
  for (let i = 0; i < pattern.length; i += 1) {
    const token = pattern[i];
    if (token === ">") return subject.length > i;
    if (subject[i] === undefined) return false;
    if (token !== "*" && token !== subject[i]) return false;
  }
  return pattern.length === subject.length;
}

/**
 * True when every subject matched by `subject` (which may hold wildcards) is also matched
 * by `allow`. Used for subscriptions, which may use wildcards.
 */
function isSubsetOfPattern(subject: string[], allow: string[]): boolean {
  if (subject.some((token, index) => token === ">" && index !== subject.length - 1)) return false;
  for (let i = 0; i < allow.length; i += 1) {
    const a = allow[i];
    if (a === ">") return subject.length > i;
    const s = subject[i];
    if (s === undefined || s === ">") return false;
    if (a === "*") continue;
    if (s !== a) return false;
  }
  return subject.length === allow.length;
}

/**
 * Deny-by-default evaluation of one subject against the descriptor.
 * - publish: the subject must be literal (NATS publishes to concrete subjects only).
 * - subscribe: the subject may use wildcards, but must stay inside an allow pattern.
 */
export function isSubjectAllowed(
  permissions: OrganizationPermissions,
  action: PermissionAction,
  subject: string,
): boolean {
  if (typeof subject !== "string" || subject.length === 0) return false;
  const tokens = subject.split(".");
  if (hasEmptyToken(tokens)) return false;

  const allow = action === "publish" ? permissions.publish.allow : permissions.subscribe.allow;
  if (action === "publish") {
    if (tokens.some((token) => token === "*" || token === ">")) return false;
    return allow.some((pattern) => matchesPattern(pattern.split("."), tokens));
  }
  return allow.some((pattern) => isSubsetOfPattern(tokens, pattern.split(".")));
}

export interface BrokerOrganization {
  readonly organizationId: string;
  /** Durable consumers the runtime credential may read. */
  readonly consumers?: readonly string[];
  /** Password issued to the organization's runtime user. Supplied by the caller's secret store. */
  readonly runtimePassword: string;
  /** Password issued to the organization's provisioner user. Supplied by the caller's secret store. */
  readonly provisionerPassword: string;
}

const UNSAFE_PASSWORD_PATTERN = /["\\]/;
const CONTROL_CHARS = Array.from({ length: 32 }, (_, i) => String.fromCharCode(i));

function assertConfigPassword(value: unknown, field: string): string {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    UNSAFE_PASSWORD_PATTERN.test(value) ||
    CONTROL_CHARS.some((ch) => value.includes(ch)) ||
    value.includes(String.fromCharCode(127))
  ) {
    throw new Error(`${field} must be a non-empty password without quotes, backslashes or control characters`);
  }
  return value;
}

function renderUserList(patterns: readonly string[]): string {
  return patterns.map((pattern) => JSON.stringify(pattern)).join(", ");
}

/**
 * Renders a complete `nats-server` configuration enforcing the descriptor for every
 * listed organization: one account per organization holding a uniquely named runtime
 * user (descriptor grants only) and a uniquely named provisioner user (JetStream
 * administration inside that account only). Unauthenticated connections are deny-all in
 * the global account. JetStream storage lives at `storeDir`. Duplicate organizations,
 * unsafe ids and unsafe passwords throw before any configuration text is produced.
 */
export function renderBrokerConfig(
  organizations: readonly BrokerOrganization[],
  storeDir = "/data",
): string {
  const seen = new Set<string>();
  const accountBlocks: string[] = [];

  for (const org of organizations) {
    const organization = assertSafeToken(org.organizationId, "organizationId");
    if (seen.has(organization)) {
      throw new Error(`duplicate organizationId: ${organization}`);
    }
    seen.add(organization);
    const permissions = buildOrganizationPermissions(organization, org.consumers ?? []);
    const runtimePassword = assertConfigPassword(org.runtimePassword, "runtimePassword");
    const provisionerPassword = assertConfigPassword(org.provisionerPassword, "provisionerPassword");

    accountBlocks.push(
      [
        `  ${JSON.stringify(organizationAccountName(organization))} {`,
        `    jetstream: enabled`,
        `    users: [`,
        `      {`,
        `        user: ${JSON.stringify(runtimeUser(organization))}`,
        `        password: ${JSON.stringify(runtimePassword)}`,
        `        permissions: {`,
        `          pub: { allow: [${renderUserList(permissions.publish.allow)}] }`,
        `          sub: { allow: [${renderUserList(permissions.subscribe.allow)}] }`,
        `        }`,
        `      }`,
        `      {`,
        `        user: ${JSON.stringify(provisionerUser(organization))}`,
        `        password: ${JSON.stringify(provisionerPassword)}`,
        `        permissions: {`,
        `          pub: { allow: ["$JS.API.>"] }`,
        `          sub: { allow: ["_INBOX.>"] }`,
        `        }`,
        `      }`,
        `    ]`,
        `  }`,
      ].join("\n"),
    );
  }

  const globalAuthorization = [
    `# The global account name is reserved and cannot be declared under accounts, so`,
    `# its deny-all no_auth_user is declared here instead. Usernames are unique per`,
    `# organization; nats-server rejects a username repeated across accounts.`,
    `authorization {`,
    `  users: [`,
    `    { user: "noauth", permissions: { pub: { deny: [">"] }, sub: { deny: [">"] } } }`,
    `  ]`,
    `}`,
    `no_auth_user: "noauth"`,
  ].join("\n");

  return [
    `# Generated by apps/api/src/platform/nats/permissions.ts (ADR-026 descriptor enforcement).`,
    `# One account per organization; the global account is deny-all for unauthenticated clients.`,
    `listen: 0.0.0.0:4222`,
    `http_port: 8222`,
    ``,
    `jetstream {`,
    `  store_dir: ${JSON.stringify(storeDir)}`,
    `}`,
    ``,
    globalAuthorization,
    ``,
    `accounts {`,
    ...accountBlocks,
    `}`,
    ``,
  ].join("\n");
}
