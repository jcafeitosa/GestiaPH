/**
 * Per-organization subject permissions for the NATS broker (ADR-026 section 4).
 *
 * The descriptor is data. The platform enforces it on the NATS server when it issues
 * credentials. This module opens no connection and creates no credential.
 *
 * Deny by default: a subject is allowed only when it is covered by an allow pattern.
 * Allow patterns are NATS subject patterns (`*` one token, `>` one or more trailing
 * tokens). No deny entries are used, because NATS applies deny before allow.
 *
 * Allowed for organization <org>, all scoped to that organization:
 * - publish events:   org.<org>.agents.<event>, one literal per AGENT_EVENTS entry
 * - publish inbox:    _INBOX.<org>.>            (request-reply, declared)
 * - subscribe inbox:  _INBOX.<org>.>            (JetStream pull replies, declared)
 * - JetStream, for stream agents-<org> and each listed durable consumer only:
 *     $JS.API.STREAM.INFO.agents-<org>
 *     $JS.API.CONSUMER.INFO.agents-<org>.<consumer>
 *     $JS.API.CONSUMER.MSG.NEXT.agents-<org>.<consumer>
 *     $JS.ACK.agents-<org>.<consumer>.>
 *
 * No consumer is created by the agent credential: the provisioner creates consumers with a
 * separate credential. No subscribe on core event subjects: the bridge publishes and the
 * consumer reads through JetStream. The account-wide `$JS.API.>` wildcard is never granted.
 *
 * JetStream shapes:
 * - NEXT: `$JS.API.CONSUMER.MSG.NEXT.<stream>.<consumer>` (NATS reference, "Get next message").
 * - ACK: observed on nats:2.15.3 for a pull consumer "platform" on stream "agents-org_alpha"
 *   as `$JS.ACK.agents-org_alpha.platform.1.1.1.1797136329665581465.0`, i.e.
 *   `$JS.ACK.<stream>.<consumer>.<delivered>.<streamSeq>.<consumerSeq>.<timestamp>.<pending>`.
 *   The consumer segment is literal in the grant, so one credential cannot ack another
 *   consumer's messages. The trailing `>` covers only the variable tokens after the consumer
 *   (delivered, seqs, timestamp, pending). Accepted in writing by Main; no literal form exists.
 * - INFO: `$JS.API.CONSUMER.INFO.<stream>.<consumer>` (NATS reference, "Consumer info").
 * Stream create, delete and purge are not granted: the platform provisions streams.
 */

import { AGENT_EVENTS, assertSafeToken } from "./subjects.ts";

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

/**
 * Builds the descriptor for one organization. The id is validated first, so wildcards,
 * dots and spaces never reach an allow pattern.
 *
 * `consumers` lists the durable consumers this credential may read. Each one becomes three
 * literal grants (INFO, NEXT, ACK). No wildcard over consumers is produced.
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
