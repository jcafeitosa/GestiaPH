import {
  announcementCreateBodySchema,
  announcementCreateResponseSchema,
  announcementListResponseSchema,
} from "@gestiaph/contracts/communications";
import { ANNOUNCE_ROLES } from "../modules/communications/announcement-rules.ts";
import { DOOR_UNLOCK_ROLE } from "../access/door-unlock-rules.ts";
import { doorUnlockBodySchema, doorUnlockResponseSchema } from "@gestiaph/contracts/access";
import { POLL_CLOSE_ROLES, POLL_MANAGE_ROLES, POLL_RESULTS_ROLES, POLL_VOTE_ROLES } from "../modules/polls/poll-rules.ts";
import { Role } from "../auth/roles.ts";
import { COUNCIL_SHELL_ROLES, FISCAL_OVERSIGHT_ROLES } from "../auth/roles.ts";
import { OBLIGATION_READ_ROLES } from "../modules/operations/obligation-rules.ts";
import { activeCopropertyBodySchema, acceptInvitationBodySchema, createInvitationBodySchema } from "@gestiaph/contracts/tenant";
import {
  activeCopropertyResponseSchema,
  invitationAcceptedSchema,
  invitationCreatedSchema,
  meSchema,
  membershipsListSchema,
  tenantPingSchema,
} from "@gestiaph/contracts/session";
import {
  agentCardSchema,
  mcpClientMetadataSchema,
  mcpGetHintSchema,
  mcpJsonRpcBodySchema,
  mcpJsonRpcResponseSchema,
  oauthNotReadySchema,
  protectedResourceMetadataSchema,
  toolInvokeBodySchema,
  toolInvokeResponseSchema,
  wompiCheckoutSignatureBodySchema,
  wompiCheckoutSignatureSchema,
  wompiMerchantConfigSchema,
  wompiWebhookBodySchema,
  wompiWebhookResponseSchema,
} from "@gestiaph/contracts/agents";
import { obligationsListSchema, pqrsListSchema } from "@gestiaph/contracts/operations";
import { councilDashboardSummarySchema } from "@gestiaph/contracts/council";
import { approvalsListSchema, rendicionStatusSchema } from "@gestiaph/contracts/governance";
import { commonAreasListSchema, reservationActionResponseSchema, reservationsListSchema } from "@gestiaph/contracts/reservations";
import {
  intranetPostCreateBodySchema,
  intranetPostEnvelopeSchema,
  intranetPostPageSchema,
  intranetPostPatchBodySchema,
} from "@gestiaph/contracts/intranet";
import { workTasksListSchema } from "@gestiaph/contracts/workforce";
import {
  edgeAnnounceBodySchema,
  edgeAnnouncedSchema,
  edgeAnnounceStatusSchema,
  edgePairingClaimBodySchema,
  edgePairingClaimedSchema,
} from "@gestiaph/contracts/edge";
import { securityIncidentsListSchema } from "@gestiaph/contracts/security";
import {
  vendorBidSubmitBodySchema,
  vendorBidSubmittedSchema,
  vendorBidsListQuerySchema,
  vendorInvitationPublicSchema,
  vendorNoQuerySchema,
  vendorInvitationCreateBodySchema,
  vendorBidOpeningApprovalSchema,
  vendorBidOpeningCountersignBodySchema,
  vendorBidOpeningRequestBodySchema,
  vendorBidOpenedSchema,
  vendorBidsListSchema,
  vendorInvitationIssuedSchema,
} from "@gestiaph/contracts/procurement";
import {
  nasApiKeyRotatedSchema,
  nasCreateBodySchema,
  nasCreatedSchema,
  nasRadiusSecretRotatedSchema,
  radiusAuthorizeBodySchema,
  radiusAuthorizeResponseSchema,
} from "@gestiaph/contracts/wifi-nas";
import {
  pollCreateBodySchema,
  pollCreatedSchema,
  pollDetailSchema,
  pollExportCsvSchema,
  pollResultsSchema,
  pollsListSchema,
  pollVoteBodySchema,
  pollVotedSchema,
} from "@gestiaph/contracts/polls";
import {
  pushSubscribedSchema,
  pushSubscriptionBodySchema,
  pushUnsubscribeBodySchema,
  vapidPublicKeySchema,
} from "@gestiaph/contracts/push";
import { z } from "zod";
import { documentAccessLogListSchema, documentApproveBodySchema, documentAssetResponseSchema, documentAssetsListSchema, documentAssetsQuerySchema, documentDownloadResponseSchema, documentFoldersListSchema, documentPagingQuerySchema, documentPublicationResponseSchema, documentPublishBodySchema, documentUploadFormSchema, documentVersionResponseSchema, } from "@gestiaph/contracts/documents";
import { fraudAssessmentBodySchema, fraudAssessmentResponseSchema, fraudHoldRejectBodySchema, fraudHoldReleaseBodySchema, fraudHoldSchema, fraudHoldsListSchema, fraudHoldsQuerySchema, } from "@gestiaph/contracts/fraud";
import { FRAUD_ROUTE_ROLES } from "../modules/fraud/policy.ts";

/** A 204 answer carries no body; the route still declares it explicitly. */
const noContentSchema = z.undefined();
import {
  applyTemplateBodySchema,
  createSpaceNodeBodySchema,
  configurationValidationSchema,
  spaceNodeCreatedSchema,
  spaceNodesListSchema,
} from "../modules/spatial/schemas.ts";
import {
  pqrsCreateBodySchema,
  pqrsDetailSchema,
  pqrsStatusBodySchema,
  sacTicketsListSchema,
  visitorsListSchema,
  parcelsPendingListSchema,
} from "@gestiaph/contracts/operations";
import { reservationCreateBodySchema, reservationCreateResponseSchema } from "@gestiaph/contracts/reservations";
import { workTaskPatchBodySchema, workTaskResponseSchema } from "@gestiaph/contracts/workforce";
import { securityAlertBodySchema, securityAlertCreatedSchema, securityIncidentCreateBodySchema, securityIncidentCreateResponseSchema } from "@gestiaph/contracts/security";
import { approvalVoteResponseSchema } from "@gestiaph/contracts/governance";
import { monthCloseNotImplementedSchema } from "@gestiaph/contracts/finance";
import {
  callTokenBodySchema,
  callTokenSchema,
  recordingConsentSchema,
  recordingRoomBodySchema,
  recordingStartSchema,
  walkieChannelsSchema,
  livekitWebhookAcceptedSchema,
  livekitWebhookBodySchema,
  walkieChannelCreateBodySchema,
  walkieChannelCreatedSchema,
  walkieMemberBodySchema,
  walkieMemberAddedSchema,
} from "@gestiaph/contracts/calls";
import {
  clientResponseSchema,
  clientsListQuerySchema,
  clientsListResponseSchema,
  clientStatusBodySchema,
  clientStatusResponseSchema,
  complianceSupportSessionsQuerySchema,
  complianceSupportSessionsResponseSchema,
  creditNoteBodySchema,
  creditNoteResponseSchema,
  financeCopropertiesQuerySchema,
  financeCopropertiesResponseSchema,
  invoicesListQuerySchema,
  invoicesListResponseSchema,
  issueInvoiceBodySchema,
  issueInvoiceResponseSchema,
  mrrQuerySchema,
  mrrResponseSchema,
  moveIncidentBodySchema,
  moveIncidentResponseSchema,
  openIncidentBodySchema,
  openIncidentResponseSchema,
  platformCopropertiesQuerySchema,
  platformCopropertiesResponseSchema,
  platformHealthSchema,
  retryJobResponseSchema,
  setFlagBodySchema,
  setFlagResponseSchema,
  startSupportSessionBodySchema,
  startSupportSessionResponseSchema,
} from "@gestiaph/contracts/platform-ops";
import {
  onboardingChecklistItemSchema,
  onboardingRunDetailSchema,
  onboardingRunReadySchema,
  onboardingRunStartBodySchema,
  onboardingRunStartedSchema,
  onboardingStepRetriedSchema,
  salesContactRevealBodySchema,
  salesContactRevealSchema,
  salesLeadCreateBodySchema,
  salesLeadCreatedSchema,
  salesLeadStageBodySchema,
  salesLeadStageChangedSchema,
  salesLeadWinBodySchema,
  salesLeadWonSchema,
  salesPipelineQuerySchema,
  salesPipelineSchema,
  salesProposalCreateBodySchema,
  salesProposalCreatedSchema,
  salesProposalListSchema,
  salesProposalStatusBodySchema,
  salesProposalStatusChangedSchema,
} from "@gestiaph/contracts/platform-sales";
import {
  coefficientCurrentSchema,
  coefficientVersionCreateBodySchema,
  coefficientVersionSchema,
  onboardingImportBodySchema,
  onboardingImportResponseSchema,
  personCreateBodySchema,
  personResponseSchema,
  personsListQuerySchema,
  personsListSchema,
  unitCreateBodySchema,
  unitPatchBodySchema,
  unitResponseSchema,
  unitsListQuerySchema,
  unitsListSchema,
  oncallContactCreateBodySchema,
  oncallContactDeleteResponseSchema,
  oncallContactPatchBodySchema,
  oncallContactResponseSchema,
  oncallContactsListSchema,
  wifiCredentialCreateBodySchema,
  wifiCredentialResponseSchema,
  wifiCredentialsListSchema,
  wifiPasswordChangeBodySchema,
  guestPasswordSchema,
} from "@gestiaph/contracts/directorio";
import {
  agentTokenResponseSchema,
  aiMandateResponseSchema,
  aiRunDetailResponseSchema,
  aiRunResponseSchema,
  approvalDecisionBodySchema,
  approvalRequestListResponseSchema,
  approvalRequestResponseSchema,
  completeRunBodySchema,
  createAiRunBodySchema,
  createMandateBodySchema,
  killSwitchReleaseRequestBodySchema,
  listApprovalsQuerySchema,
  engageKillSwitchBodySchema,
  killSwitchListResponseSchema,
  killSwitchResponseSchema,
  recordToolCallBodySchema,
  releaseKillSwitchBodySchema,
  requestApprovalBodySchema,
  toolCallResponseSchema,
} from "@gestiaph/contracts/ai";
import type { RouteKey, RouteMeta } from "./types.ts";

/** Roles that may read the PQRS list and detail. */
const PQRS_READ_ROLES = [Role.ADMIN_PH, Role.STAFF, Role.PRESIDENTE_CONSEJO, Role.CONSEJERO] as const;

/** Council members who vote on approvals (the secretario drafts and convenes, it does not vote). */
const COUNCIL_VOTING_ROLES = [Role.PRESIDENTE_CONSEJO, Role.CONSEJERO, Role.TESORERO_CONSEJO] as const;

/** Readers of approvals and rendicion status. */
const APPROVAL_READ_ROLES = [
  ...COUNCIL_SHELL_ROLES,
  Role.ADMIN_PH,
  Role.REVISOR_FISCAL,
  Role.ACCOUNTANT,
] as const;

/** Roles that can obtain a LiveKit grant in at least one room kind (see livekit/rooms.ts GRANTS). */
const CALL_TOKEN_ROLES = [
  Role.PORTERIA,
  Role.STAFF,
  Role.ADMIN_PH,
  Role.PRESIDENTE_CONSEJO,
  Role.SECRETARIO_CONSEJO,
  Role.CONSEJERO,
  Role.TESORERO_CONSEJO,
  Role.REVISOR_FISCAL,
  Role.COPROPIETARIO,
  Role.RESIDENTE,
] as const;

/** M42 AI runs and kill switch: administrators and the director supervise agents (US-1, US-2). */
const AI_SUPERVISOR_ROLES = [Role.ADMIN_PH, Role.DIRECTOR] as const;

/** Roles that may read or write wifi resident credentials. */
const RESIDENT_ROLES = [Role.RESIDENTE, Role.COPROPIETARIO] as const;

const portalBannerResponseSchema = z.object({
  banner: z
    .union([
      z.object({ kind: z.literal("communique"), id: z.string(), title: z.string(), body: z.string() }),
      z.object({
        kind: z.literal("ad"),
        campaignId: z.string(),
        label: z.literal("Patrocinado"),
        advertiser: z.string(),
        imageUrl: z.string(),
        clickUrl: z.string().optional(),
      }),
    ])
    .nullable(),
});
const eventCredentialSchema = z.object({
  id: z.string().uuid(),
  reservationId: z.string().uuid(),
  username: z.string(),
  password: z.string(),
  maxGuests: z.number().int(),
  validFrom: z.string(),
  validUntil: z.string(),
  status: z.enum(["active", "revoked"]),
});
const eventCredentialsListSchema = z.object({ credentials: z.array(eventCredentialSchema) });
const eventCredentialResponseSchema = z.object({ credential: eventCredentialSchema });

/** Roles that may read the on-call list (writes stay admin_ph). */
const INTRANET_READ_ROLES = [
  Role.RESIDENTE,
  Role.COPROPIETARIO,
  Role.ADMIN_PH,
  Role.STAFF,
  Role.PORTERIA,
  ...COUNCIL_SHELL_ROLES,
] as const;
const ONCALL_READ_ROLES = [Role.ADMIN_PH, Role.PORTERIA, Role.STAFF, ...COUNCIL_SHELL_ROLES] as const;

/** Header parameters of the M43 routes (documented in the spec, read by procurement/handlers.ts). */
const VENDOR_TOKEN_PARAM = {
  name: "X-Vendor-Token",
  description: "Single-use invitation token from the vendor's link. The only credential of the public vendor routes.",
  required: true,
} as const;
const IDEMPOTENCY_KEY_PARAM = {
  name: "Idempotency-Key",
  description: "Client key, 8 to 128 characters. Required on submit and on the opening request.",
  required: true,
} as const;

const obligationListQuerySchema = z.object({
  from: z.iso.date().optional().describe("First due date of the range, inclusive (YYYY-MM-DD)."),
  to: z.iso.date().optional().describe("Last due date of the range, inclusive (YYYY-MM-DD)."),
});

/** Document readers: every role with a document capability. Residents see published assets of resident categories only. */
const DOCUMENT_READ_ROLES = [
  Role.ADMIN_PH,
  Role.DIRECTOR,
  Role.ACCOUNTANT,
  Role.PRESIDENTE_CONSEJO,
  Role.CONSEJERO,
  Role.TESORERO_CONSEJO,
  Role.SECRETARIO_CONSEJO,
  Role.REVISOR_FISCAL,
  Role.RESIDENTE,
  Role.COPROPIETARIO,
] as const;

/** Upload, new version and submit or return for review: admin_ph and secretario_consejo, plus accountant for FIN. */
const DOCUMENT_EDIT_ROLES = [
  Role.ADMIN_PH,
  Role.SECRETARIO_CONSEJO,
  Role.ACCOUNTANT,
] as const;

/** Approval of a document in review: the council members who vote (the treasurer approves FIN only). */
const DOCUMENT_APPROVE_ROLES = [
  Role.PRESIDENTE_CONSEJO,
  Role.CONSEJERO,
  Role.TESORERO_CONSEJO,
] as const;

/** Publication of an approved version. */
const DOCUMENT_PUBLISH_ROLES = [
  Role.SECRETARIO_CONSEJO,
  Role.DIRECTOR,
  Role.ADMIN_PH,
] as const;

/** Archive and soft delete of an asset. */
const DOCUMENT_ARCHIVE_ROLES = [Role.DIRECTOR, Role.ADMIN_PH] as const;

/** Fail-closed answers of the M36 signature bridge: the flow does not exist yet, so the route answers 501 (never a fake envelope). */
const signatureFlowUnavailableSchema = z.object({
  error: z.literal("signature_flow_unavailable"),
  message: z.string(),
});

/** Google Drive bridge refusal: nothing is connected yet (G-GOOGLE-WORKSPACE), so the route always answers 409. */
const driveLinkRefusedSchema = z.object({
  error: z.literal("google_not_connected"),
  message: z.string(),
});

/** Reader of the document access log. */
const DOCUMENT_LOG_ROLES = [Role.DIRECTOR, Role.REVISOR_FISCAL] as const;

export const ROUTE_CATALOG: Record<RouteKey, RouteMeta> = {
  // Root and docs
  "GET /health": { access: "public", tag: "docs", summary: "Read API and database readiness" },
  "OPTIONS /": { access: "public", tag: "docs", summary: "Answer CORS preflight for the root path" },
  "OPTIONS /*": { access: "public", tag: "docs", summary: "Answer CORS preflight for any path" },
  "GET /v1": { access: "public", tag: "docs", summary: "Describe the API and list its routes in development" },
  "GET /openapi": { access: "public", tag: "docs", summary: "Open the interactive API reference" },
  "GET /openapi/json": { access: "public", tag: "docs", summary: "Fetch the OpenAPI document as JSON" },
  "GET /v1/dev/auth-status": {
    access: "public",
    tag: "tenant",
    summary: "Report the development auth configuration",
    devOnly: true,
  },

  // Tenant session and memberships
  "GET /v1/me": { access: "session", tag: "tenant", summary: "Return the authenticated user", response: meSchema },
  "GET /v1/session/memberships": {
    access: "session",
    tag: "tenant",
    summary: "List the caller's coproperty memberships",
    response: membershipsListSchema,
  },
  "POST /v1/session/active-coproperty": {
    access: "session",
    tag: "tenant",
    summary: "Set the active coproperty for the session",
    body: activeCopropertyBodySchema,
    response: activeCopropertyResponseSchema,
  },
  "POST /v1/memberships/invitations": {
    access: "tenant",
    tag: "tenant",
    summary: "Invite a user to a coproperty with roles",
    roles: [Role.ADMIN_PH],
    body: createInvitationBodySchema,
    response: invitationCreatedSchema,
    successStatus: 201,
  },
  "POST /v1/memberships/invitations/accept": {
    access: "session",
    tag: "tenant",
    summary: "Accept a coproperty invitation",
    body: acceptInvitationBodySchema,
    response: invitationAcceptedSchema,
    successStatus: 201,
  },
  "GET /v1/tenant/ping": {
    access: "tenant",
    tag: "tenant",
    summary: "Check tenant context and RLS scope",
    response: tenantPingSchema,
  },

  // Council and governance
  "GET /v1/council/dashboard-summary": {
    access: "tenant",
    tag: "council",
    summary: "Read the council dashboard summary",
    roles: [...COUNCIL_SHELL_ROLES, ...FISCAL_OVERSIGHT_ROLES, Role.ADMIN_PH],
    response: councilDashboardSummarySchema,
  },
  "GET /v1/governance/approvals": {
    access: "tenant",
    tag: "governance",
    summary: "List governance approvals",
    roles: APPROVAL_READ_ROLES,
    response: approvalsListSchema,
  },
  "POST /v1/governance/approvals/:id/vote": {
    access: "tenant",
    tag: "governance",
    summary: "Cast the caller's vote on an approval",
    roles: COUNCIL_VOTING_ROLES,
    noBody: true,
    response: approvalVoteResponseSchema,
  },
  "GET /v1/governance/rendicion-status": {
    access: "tenant",
    tag: "governance",
    summary: "Read the rendicion de cuentas status",
    roles: APPROVAL_READ_ROLES,
    response: rendicionStatusSchema,
  },

  // Finance and obligations
  "GET /v1/finance/month-close": {
    access: "tenant",
    tag: "finance",
    summary: "Read the month-close checklist for a period",
    roles: [...COUNCIL_SHELL_ROLES, ...FISCAL_OVERSIGHT_ROLES, Role.ADMIN_PH, Role.DIRECTOR],
    // The handler always answers 501 not_implemented (no persisted close yet). Documented as the only response.
    response: monthCloseNotImplementedSchema,
    successStatus: 501,
  },
  "GET /v1/obligations": {
    access: "tenant",
    tag: "obligations",
    summary: "List legal and regulatory obligations",
    roles: OBLIGATION_READ_ROLES,
    query: obligationListQuerySchema,
    // The handler checks from/to itself and answers 422 (invalid_date, invalid_range), not 400.
    validationErrors: ["422"],
    response: obligationsListSchema,
  },

  // Calls and security alerts
  "POST /v1/calls/token": {
    access: "tenant",
    tag: "calls",
    summary: "Mint a LiveKit join token for a room",
    roles: CALL_TOKEN_ROLES,
    body: callTokenBodySchema,
    response: callTokenSchema,
  },
  "GET /v1/calls/walkie/channels": {
    access: "tenant",
    tag: "calls",
    summary: "List walkie-talkie channels",
    roles: [Role.PORTERIA, Role.STAFF, Role.ADMIN_PH],
    response: walkieChannelsSchema,
  },
  "POST /v1/calls/walkie/channels": {
    access: "tenant",
    tag: "calls",
    summary: "Create a walkie-talkie channel",
    roles: [Role.ADMIN_PH],
    body: walkieChannelCreateBodySchema,
    response: walkieChannelCreatedSchema,
    successStatus: 201,
  },
  "POST /v1/calls/walkie/channels/:id/members": {
    access: "tenant",
    tag: "calls",
    summary: "Add a member to a walkie-talkie channel",
    roles: [Role.ADMIN_PH],
    body: walkieMemberBodySchema,
    response: walkieMemberAddedSchema,
    successStatus: 201,
  },
  "DELETE /v1/calls/walkie/channels/:id/members/:userId": {
    access: "tenant",
    tag: "calls",
    summary: "Remove a member from a walkie-talkie channel",
    roles: [Role.ADMIN_PH],
    noBody: true,
    response: noContentSchema,
    successStatus: 204,
  },
  "POST /v1/calls/recording/consent": {
    access: "tenant",
    tag: "calls",
    summary: "Record a participant's consent to assembly recording",
    roles: [Role.SECRETARIO_CONSEJO, Role.COPROPIETARIO, Role.RESIDENTE, Role.ADMIN_PH],
    body: recordingRoomBodySchema,
    response: recordingConsentSchema,
    successStatus: 201,
  },
  "POST /v1/calls/recording/start": {
    access: "tenant",
    tag: "calls",
    summary: "Start an assembly recording once all participants consented",
    roles: [Role.SECRETARIO_CONSEJO],
    body: recordingRoomBodySchema,
    response: recordingStartSchema,
    successStatus: 202,
  },
  "GET /v1/push/vapid-public-key": {
    access: "tenant",
    tag: "push",
    summary: "Get the VAPID public key for Web Push subscriptions",
    response: vapidPublicKeySchema,
  },
  "POST /v1/push/subscriptions": {
    access: "tenant",
    tag: "push",
    summary: "Register the caller's Web Push subscription",
    body: pushSubscriptionBodySchema,
    response: pushSubscribedSchema,
    successStatus: 201,
  },
  "DELETE /v1/push/subscriptions": {
    access: "tenant",
    tag: "push",
    summary: "Remove the caller's Web Push subscription",
    body: pushUnsubscribeBodySchema,
    response: noContentSchema,
    successStatus: 204,
  },
  "POST /v1/livekit/webhook": {
    access: "secret",
    tag: "calls",
    summary: "Receive a signed LiveKit server webhook (202 accepted; 204 for unverified or unknown-tenant events)",
    body: livekitWebhookBodySchema,
    response: livekitWebhookAcceptedSchema,
    successStatus: 202,
  },
  "POST /v1/security/alerts": {
    access: "tenant",
    tag: "security",
    summary: "Raise a panic alert or an emergency broadcast",
    body: securityAlertBodySchema,
    response: securityAlertCreatedSchema,
    successStatus: 201,
  },

  // PQRS
  "GET /v1/pqrs": { access: "tenant", tag: "pqrs", summary: "List PQRS requests", roles: PQRS_READ_ROLES, response: pqrsListSchema },
  "POST /v1/pqrs": {
    access: "tenant",
    tag: "pqrs",
    summary: "Create a PQRS request",
    roles: [Role.ADMIN_PH, Role.RESIDENTE, Role.COPROPIETARIO],
    body: pqrsCreateBodySchema,
    response: pqrsDetailSchema,
    successStatus: 201,
  },
  "GET /v1/pqrs/:id": {
    access: "tenant",
    tag: "pqrs",
    summary: "Get a PQRS request",
    roles: PQRS_READ_ROLES,
    response: pqrsDetailSchema,
  },
  "PATCH /v1/pqrs/:id/status": {
    access: "tenant",
    tag: "pqrs",
    summary: "Change the status of a PQRS request",
    roles: [Role.ADMIN_PH, Role.STAFF],
    body: pqrsStatusBodySchema,
    response: pqrsDetailSchema,
  },

  // M17 encuestas y votación ligera
  "GET /v1/communications/announcements": {
    access: "tenant",
    tag: "communications",
    summary: "List announcements (managers also see unpublished rows)",
    response: announcementListResponseSchema,
  },
  "POST /v1/communications/announcements": {
    access: "tenant",
    tag: "communications",
    summary: "Publish an announcement (Idempotency-Key required; crisis is admin only)",
    roles: ANNOUNCE_ROLES,
    headers: [IDEMPOTENCY_KEY_PARAM],
    body: announcementCreateBodySchema,
    response: announcementCreateResponseSchema,
    successStatus: 201,
  },
  "POST /v1/access/doors/:id/unlock": {
    access: "tenant",
    tag: "access",
    summary: "Queue an unlock command for a door (supervisor_seguridad, reason required, Idempotency-Key required)",
    roles: [DOOR_UNLOCK_ROLE],
    body: doorUnlockBodySchema,
    response: doorUnlockResponseSchema,
    successStatus: 201,
  },
  "GET /v1/polls": {
    access: "tenant",
    tag: "polls",
    summary: "List polls of the coproperty (drafts only for admin_ph and presidente_consejo)",
    roles: [...POLL_MANAGE_ROLES, ...POLL_RESULTS_ROLES, ...POLL_VOTE_ROLES],
    response: pollsListSchema,
  },
  "POST /v1/polls": {
    access: "tenant",
    tag: "polls",
    summary: "Create a poll draft",
    roles: POLL_MANAGE_ROLES,
    body: pollCreateBodySchema,
    response: pollCreatedSchema,
    successStatus: 201,
  },
  "GET /v1/polls/:id": {
    access: "tenant",
    tag: "polls",
    summary: "Get a poll with its options",
    roles: [...POLL_MANAGE_ROLES, ...POLL_RESULTS_ROLES, ...POLL_VOTE_ROLES],
    response: pollDetailSchema,
  },
  "POST /v1/polls/:id/publish": {
    access: "tenant",
    tag: "polls",
    summary: "Publish a poll",
    roles: POLL_MANAGE_ROLES,
    noBody: true,
    response: pollDetailSchema,
  },
  "POST /v1/polls/:id/close": {
    access: "tenant",
    tag: "polls",
    summary: "Close a poll",
    roles: POLL_CLOSE_ROLES,
    noBody: true,
    response: pollDetailSchema,
  },
  "POST /v1/polls/:id/votes": {
    access: "tenant",
    tag: "polls",
    summary: "Cast or change the vote of a unit (201 first vote, 200 when an allowed change replaces it)",
    roles: POLL_VOTE_ROLES,
    body: pollVoteBodySchema,
    response: pollVotedSchema,
    successStatus: 201,
  },
  "GET /v1/polls/:id/results": {
    access: "tenant",
    tag: "polls",
    summary: "Aggregated poll results (suppressed below the minimum respondents)",
    roles: POLL_RESULTS_ROLES,
    response: pollResultsSchema,
  },
  "GET /v1/polls/:id/export": {
    access: "tenant",
    tag: "polls",
    summary: "Export aggregated results as CSV after close",
    roles: POLL_RESULTS_ROLES,
    response: pollExportCsvSchema,
    responseContentType: "text/csv",
  },

  // Directorio: units, persons, coefficients, imports
  "GET /v1/units": {
    access: "tenant",
    tag: "directorio",
    summary: "List units",
    query: unitsListQuerySchema,
    response: unitsListSchema,
    roles: [
      Role.ADMIN_PH,
      Role.DIRECTOR,
      Role.PRESIDENTE_CONSEJO,
      Role.CONSEJERO,
      Role.TESORERO_CONSEJO,
      Role.SECRETARIO_CONSEJO,
      Role.STAFF,
    ],
  },
  // Directorio: copropiedad spatial tree (M67)
  "GET /v1/space-nodes": {
    access: "tenant",
    tag: "directorio",
    summary: "List the copropiedad spatial tree",
    roles: [
      Role.ADMIN_PH,
      Role.DIRECTOR,
      Role.PRESIDENTE_CONSEJO,
      Role.CONSEJERO,
      Role.TESORERO_CONSEJO,
      Role.SECRETARIO_CONSEJO,
    ],
    response: spaceNodesListSchema,
  },
  // Directorio: configuration validation computed on the server (unitNodes)
  "GET /v1/space-nodes/validation": {
    access: "tenant",
    tag: "directorio",
    summary: "Read the directorio configuration validation",
    roles: [Role.ADMIN_PH, Role.DIRECTOR, Role.PRESIDENTE_CONSEJO, Role.CONSEJERO, Role.TESORERO_CONSEJO, Role.SECRETARIO_CONSEJO],
    response: configurationValidationSchema,
  },
  "POST /v1/space-nodes": {
    access: "tenant",
    tag: "directorio",
    summary: "Create a spatial tree node",
    roles: [Role.ADMIN_PH],
    body: createSpaceNodeBodySchema,
    response: spaceNodeCreatedSchema,
    successStatus: 201,
  },
  "POST /v1/space-nodes/template": {
    access: "tenant",
    tag: "directorio",
    summary: "Create the spatial tree from a typology template",
    roles: [Role.ADMIN_PH],
    body: applyTemplateBodySchema,
    response: spaceNodesListSchema,
    successStatus: 201,
  },
  "POST /v1/units": {
    access: "tenant",
    tag: "directorio",
    summary: "Create a unit",
    roles: [Role.ADMIN_PH, Role.DIRECTOR],
    body: unitCreateBodySchema,
    response: unitResponseSchema,
    successStatus: 201,
  },
  "PATCH /v1/units/:id": {
    access: "tenant",
    tag: "directorio",
    summary: "Update a unit",
    body: unitPatchBodySchema,
    response: unitResponseSchema,
    roles: [Role.ADMIN_PH, Role.DIRECTOR],
  },
  "GET /v1/persons": {
    access: "tenant",
    tag: "directorio",
    summary: "List persons of the coproperty",
    query: personsListQuerySchema,
    response: personsListSchema,
    roles: [Role.ADMIN_PH, Role.DIRECTOR, ...COUNCIL_SHELL_ROLES],
  },
  "POST /v1/persons": {
    access: "tenant",
    tag: "directorio",
    summary: "Create a person",
    roles: [Role.ADMIN_PH],
    body: personCreateBodySchema,
    response: personResponseSchema,
    successStatus: 201,
  },
  "POST /v1/onboarding/imports": {
    access: "tenant",
    tag: "directorio",
    summary: "Import units in bulk during onboarding",
    body: onboardingImportBodySchema,
    response: onboardingImportResponseSchema,
    successStatus: 201,
    roles: [Role.ADMIN_PH, Role.DIRECTOR],
  },
  "GET /v1/coefficients/current": {
    access: "tenant",
    tag: "directorio",
    summary: "Read the current coefficient version",
    response: coefficientCurrentSchema,
    roles: [Role.ADMIN_PH, Role.DIRECTOR, ...COUNCIL_SHELL_ROLES],
  },
  "POST /v1/coefficients/versions": {
    access: "tenant",
    tag: "directorio",
    summary: "Create a draft coefficient version",
    body: coefficientVersionCreateBodySchema,
    response: coefficientVersionSchema,
    successStatus: 201,
    roles: [Role.ADMIN_PH],
  },
  "POST /v1/coefficients/versions/:id/publish": {
    access: "tenant",
    tag: "directorio",
    summary: "Publish a coefficient version",
    noBody: true,
    response: coefficientVersionSchema,
    roles: [Role.ADMIN_PH],
  },

  // Operations: SAC, porteria, parcels, common areas, reservations, workforce, security incidents
  "GET /v1/sac/tickets": {
    access: "tenant",
    tag: "sac",
    summary: "List SAC tickets",
    roles: [Role.ADMIN_PH, Role.DIRECTOR, Role.STAFF],
    response: sacTicketsListSchema,
  },
  "GET /v1/porteria/visitors": {
    access: "tenant",
    tag: "porteria",
    summary: "List visitors at the gatehouse",
    roles: [Role.PORTERIA, Role.ADMIN_PH],
    response: visitorsListSchema,
  },
  "GET /v1/parcels/pending": {
    access: "tenant",
    tag: "parcels",
    summary: "List pending parcels",
    roles: [Role.PORTERIA, Role.ADMIN_PH],
    response: parcelsPendingListSchema,
  },
  "GET /v1/common-areas": {
    access: "tenant",
    tag: "reservations",
    summary: "List common areas",
    roles: [Role.ADMIN_PH, Role.DIRECTOR, Role.RESIDENTE, Role.COPROPIETARIO, Role.PORTERIA, Role.STAFF],
    response: commonAreasListSchema,
  },
  "GET /v1/reservations": {
    access: "tenant",
    tag: "reservations",
    summary: "List common-area reservations",
    roles: [Role.ADMIN_PH, Role.DIRECTOR, Role.PORTERIA, Role.STAFF],
    response: reservationsListSchema,
  },
  "GET /v1/reservations/mine": {
    access: "tenant",
    tag: "reservations",
    summary: "List the reservations of the units the resident holds",
    roles: [...RESIDENT_ROLES],
    response: reservationsListSchema,
  },
  "POST /v1/reservations": {
    access: "tenant",
    tag: "reservations",
    summary: "Create a common-area reservation",
    roles: [Role.ADMIN_PH, Role.DIRECTOR, Role.RESIDENTE, Role.COPROPIETARIO],
    body: reservationCreateBodySchema,
    response: reservationCreateResponseSchema,
    successStatus: 201,
  },
  "POST /v1/reservations/:id/approve": {
    access: "tenant",
    tag: "reservations",
    summary: "Approve a pending common-area reservation",
    roles: [Role.ADMIN_PH],
    noBody: true,
    response: reservationActionResponseSchema,
  },
  "POST /v1/reservations/:id/reject": {
    access: "tenant",
    tag: "reservations",
    summary: "Reject a pending common-area reservation",
    roles: [Role.ADMIN_PH],
    noBody: true,
    response: reservationActionResponseSchema,
  },
  "POST /v1/reservations/:id/cancel": {
    access: "tenant",
    tag: "reservations",
    summary: "Cancel a reservation (admin, or the resident who holds the unit)",
    roles: [Role.ADMIN_PH, Role.RESIDENTE, Role.COPROPIETARIO],
    noBody: true,
    response: reservationActionResponseSchema,
  },
  "GET /v1/workforce/tasks": {
    access: "tenant",
    tag: "workforce",
    summary: "List work tasks",
    roles: [Role.ADMIN_PH, Role.DIRECTOR, Role.STAFF, Role.PORTERIA],
    response: workTasksListSchema,
  },
  "PATCH /v1/workforce/tasks/:id": {
    access: "tenant",
    tag: "workforce",
    summary: "Update a work task",
    roles: [Role.ADMIN_PH, Role.DIRECTOR, Role.STAFF],
    body: workTaskPatchBodySchema,
    response: workTaskResponseSchema,
  },
  "GET /v1/security/incidents": {
    access: "tenant",
    tag: "security",
    summary: "List security incidents",
    roles: [Role.ADMIN_PH, Role.PORTERIA, Role.STAFF, Role.PRESIDENTE_CONSEJO, Role.CONSEJERO],
    response: securityIncidentsListSchema,
  },
  "POST /v1/security/incidents": {
    access: "tenant",
    tag: "security",
    summary: "Report a security incident",
    roles: [Role.ADMIN_PH, Role.PORTERIA, Role.STAFF],
    body: securityIncidentCreateBodySchema,
    response: securityIncidentCreateResponseSchema,
    successStatus: 201,
  },

  // Edge video security (M71): zero-touch pairing
  "POST /v1/edge/announce": {
    access: "public",
    tag: "security",
    summary: "Announce an edge appliance and receive a pairing code",
    body: edgeAnnounceBodySchema,
    response: edgeAnnouncedSchema,
    successStatus: 201,
  },
  "GET /v1/edge/announce/status": {
    access: "public",
    tag: "security",
    summary: "Poll the pairing status of an announced edge appliance",
    response: edgeAnnounceStatusSchema,
  },
  "POST /v1/seguridad/video/pairing/claim": {
    access: "tenant",
    tag: "security",
    summary: "Claim an edge appliance with its pairing code",
    roles: [Role.ADMIN_PH, Role.PORTERIA],
    body: edgePairingClaimBodySchema,
    response: edgePairingClaimedSchema,
    successStatus: 201,
  },

  // Wifi and RADIUS
  "GET /v1/wifi/credentials": {
    access: "tenant",
    tag: "wifi",
    summary: "List the caller's wifi credentials",
    response: wifiCredentialsListSchema,
    roles: RESIDENT_ROLES,
  },
  "POST /v1/wifi/credentials": {
    access: "tenant",
    tag: "wifi",
    summary: "Create a wifi credential",
    body: wifiCredentialCreateBodySchema,
    response: wifiCredentialResponseSchema,
    successStatus: 201,
    roles: RESIDENT_ROLES,
  },
  "PUT /v1/wifi/credentials/:id/password": {
    access: "tenant",
    tag: "wifi",
    summary: "Change the password of a wifi credential",
    body: wifiPasswordChangeBodySchema,
    response: wifiCredentialResponseSchema,
    roles: RESIDENT_ROLES,
  },
  "DELETE /v1/wifi/credentials/:id": {
    access: "tenant",
    tag: "wifi",
    summary: "Revoke a wifi credential",
    noBody: true,
    response: wifiCredentialResponseSchema,
    roles: RESIDENT_ROLES,
  },
  "POST /v1/wifi/nas-devices": {
    access: "tenant",
    tag: "wifi",
    summary: "Register a NAS device (access point controller); credentials are shown once",
    roles: [Role.ADMIN_PH],
    body: nasCreateBodySchema,
    response: nasCreatedSchema,
    successStatus: 201,
  },
  "POST /v1/wifi/nas-devices/:id/rotate-api-key": {
    access: "tenant",
    tag: "wifi",
    summary: "Rotate the API key of a NAS device",
    roles: [Role.ADMIN_PH],
    noBody: true,
    response: nasApiKeyRotatedSchema,
  },
  "POST /v1/wifi/nas-devices/:id/rotate-radius-secret": {
    access: "tenant",
    tag: "wifi",
    summary: "Rotate the RADIUS shared secret of a NAS device",
    roles: [Role.ADMIN_PH],
    noBody: true,
    response: nasRadiusSecretRotatedSchema,
  },
  "POST /v1/internal/radius/:coproperty_id/authorize": {
    access: "secret",
    tag: "wifi",
    summary: "Authorize a resident wifi login for FreeRADIUS (per-NAS Bearer key + X-Radius-Nas header)",
    body: radiusAuthorizeBodySchema,
    response: radiusAuthorizeResponseSchema,
  },
  "GET /v1/internal/wifi/portal/:coproperty_id/banner": {
    access: "secret",
    tag: "wifi",
    summary: "Read the captive portal banner (communique first, then a labeled sponsored ad)",
    response: portalBannerResponseSchema,
  },
  "GET /v1/wifi/event-credentials": {
    access: "tenant",
    tag: "wifi",
    summary: "List the caller's active event wifi credentials (reservations they booked)",
    roles: RESIDENT_ROLES,
    response: eventCredentialsListSchema,
  },
  "POST /v1/wifi/event-credentials/:id/regenerate": {
    access: "tenant",
    tag: "wifi",
    summary: "Regenerate the password of an event wifi credential; the old one stops working",
    roles: RESIDENT_ROLES,
    body: z.object({}),
    response: eventCredentialResponseSchema,
  },
  "GET /v1/wifi/guest-password": {
    access: "tenant",
    tag: "wifi",
    summary: "Read the daily guest wifi password",
    response: guestPasswordSchema,
    roles: [Role.PORTERIA, Role.ADMIN_PH],
  },

  // On-call contacts
  "GET /v1/oncall-contacts": {
    access: "tenant",
    tag: "oncall",
    summary: "List on-call contacts",
    response: oncallContactsListSchema,
    roles: ONCALL_READ_ROLES,
  },
  "POST /v1/oncall-contacts": {
    access: "tenant",
    tag: "oncall",
    summary: "Create an on-call contact",
    roles: [Role.ADMIN_PH],
    body: oncallContactCreateBodySchema,
    response: oncallContactResponseSchema,
    successStatus: 201,
  },
  "PATCH /v1/oncall-contacts/:id": {
    access: "tenant",
    tag: "oncall",
    summary: "Update an on-call contact",
    body: oncallContactPatchBodySchema,
    response: oncallContactResponseSchema,
    roles: [Role.ADMIN_PH],
  },
  "DELETE /v1/oncall-contacts/:id": {
    access: "tenant",
    tag: "oncall",
    summary: "Delete an on-call contact",
    noBody: true,
    response: oncallContactDeleteResponseSchema,
    successStatus: 204,
    roles: [Role.ADMIN_PH],
  },

  // M69 intranet: news, notices and utilities
  "GET /v1/intranet/posts": {
    access: "tenant",
    tag: "intranet",
    summary: "List published intranet posts (news, notices, utilities)",
    roles: INTRANET_READ_ROLES,
    response: intranetPostPageSchema,
  },
  "GET /v1/intranet/posts/manage": {
    access: "tenant",
    tag: "intranet",
    summary: "List intranet posts of every status for administration",
    roles: [Role.ADMIN_PH],
    response: intranetPostPageSchema,
  },
  "POST /v1/intranet/posts": {
    access: "tenant",
    tag: "intranet",
    summary: "Create an intranet post",
    roles: [Role.ADMIN_PH],
    response: intranetPostEnvelopeSchema,
    body: intranetPostCreateBodySchema,
  },
  "PATCH /v1/intranet/posts/:id": {
    access: "tenant",
    tag: "intranet",
    summary: "Update, publish or archive an intranet post",
    roles: [Role.ADMIN_PH],
    response: intranetPostEnvelopeSchema,
    body: intranetPostPatchBodySchema,
  },

  // M42 Agent OS: runs, tool calls, approvals, kill switch (apps/api/src/modules/ai). Agent routes take the signed agent
  // token; human routes take the session and refuse a valid agent token.
  "POST /v1/ai/runs": {
    access: "agent",
    tag: "ai",
    summary: "Open an AI run under the agent's active mandate (idempotent by key)",
    body: createAiRunBodySchema,
    response: aiRunResponseSchema,
    successStatus: 201,
  },
  "POST /v1/ai/runs/:id/tool-calls": {
    access: "agent",
    tag: "ai",
    summary: "Record a tool call of a running AI run, chained by hash",
    body: recordToolCallBodySchema,
    response: toolCallResponseSchema,
    successStatus: 201,
  },
  "POST /v1/ai/runs/:id/approval-requests": {
    access: "agent",
    tag: "ai",
    summary: "Escalate a recorded tool call: open an ApprovalRequest and move the run to awaiting_approval",
    body: requestApprovalBodySchema,
    response: approvalRequestResponseSchema,
    successStatus: 201,
  },
  "POST /v1/ai/runs/:id/complete": {
    access: "agent",
    tag: "ai",
    summary: "End a running AI run as completed or failed",
    body: completeRunBodySchema,
    response: aiRunResponseSchema,
  },
  "GET /v1/ai/runs/:id": {
    access: "tenant",
    tag: "ai",
    summary: "Read an AI run with its tool calls and the hash-chain check",
    roles: AI_SUPERVISOR_ROLES,
    response: aiRunDetailResponseSchema,
  },
  "POST /v1/ai/runs/:id/cancel": {
    access: "tenant",
    tag: "ai",
    summary: "Cancel an AI run; its pending approvals expire and no new tool call runs",
    roles: AI_SUPERVISOR_ROLES,
    noBody: true,
    response: aiRunResponseSchema,
  },
  "POST /v1/ai/approval-requests/:id/decision": {
    access: "tenant",
    tag: "ai",
    summary: "Approve or reject an ApprovalRequest (a human decides; an agent is refused)",
    roles: AI_SUPERVISOR_ROLES,
    body: approvalDecisionBodySchema,
    response: approvalRequestResponseSchema,
  },
  "POST /v1/ai/kill-switch": {
    access: "tenant",
    tag: "ai",
    summary: "Engage a kill switch for this coproperty, a module or an agent (effective on the next tool call)",
    roles: AI_SUPERVISOR_ROLES,
    body: engageKillSwitchBodySchema,
    response: killSwitchResponseSchema,
    successStatus: 201,
  },
  "GET /v1/ai/kill-switch": {
    access: "tenant",
    tag: "ai",
    summary: "List kill switches visible to this coproperty (its own and the global ones)",
    roles: AI_SUPERVISOR_ROLES,
    response: killSwitchListResponseSchema,
  },
  "POST /v1/ai/kill-switch/:id/release": {
    access: "tenant",
    tag: "ai",
    summary: "Release a kill switch; needs an approved ApprovalRequest of this coproperty",
    roles: AI_SUPERVISOR_ROLES,
    body: releaseKillSwitchBodySchema,
    response: killSwitchResponseSchema,
  },
  "POST /v1/ai/runs/:id/pause": {
    access: "tenant",
    tag: "ai",
    summary: "Pause a running AI run; no tool call runs until it is resumed",
    roles: AI_SUPERVISOR_ROLES,
    noBody: true,
    response: aiRunResponseSchema,
  },
  "POST /v1/ai/runs/:id/resume": {
    access: "tenant",
    tag: "ai",
    summary: "Resume a paused AI run; refused unless its mandate is active",
    roles: AI_SUPERVISOR_ROLES,
    noBody: true,
    response: aiRunResponseSchema,
  },
  "GET /v1/ai/approvals": {
    access: "tenant",
    tag: "ai",
    summary: "List the approval requests of the coproperty, by status (default pending)",
    roles: AI_SUPERVISOR_ROLES,
    query: listApprovalsQuerySchema,
    response: approvalRequestListResponseSchema,
  },
  "POST /v1/ai/mandates": {
    access: "tenant",
    tag: "ai",
    summary: "Create an agent mandate: modules, tools and value limit for one agent (one active per agent)",
    roles: AI_SUPERVISOR_ROLES,
    body: createMandateBodySchema,
    successStatus: 201,
    response: aiMandateResponseSchema,
  },
  "POST /v1/ai/mandates/:id/suspend": {
    access: "tenant",
    tag: "ai",
    summary: "Suspend an agent mandate; every guard then refuses its runs",
    roles: AI_SUPERVISOR_ROLES,
    noBody: true,
    response: aiMandateResponseSchema,
  },
  "POST /v1/ai/mandates/:id/revoke": {
    access: "tenant",
    tag: "ai",
    summary: "Revoke an agent mandate permanently",
    roles: AI_SUPERVISOR_ROLES,
    noBody: true,
    response: aiMandateResponseSchema,
  },
  "POST /v1/ai/mandates/:id/token": {
    access: "tenant",
    tag: "ai",
    summary: "Issue a short-lived agent token for an active mandate (returned once, administrators only)",
    roles: [Role.ADMIN_PH],
    noBody: true,
    response: agentTokenResponseSchema,
  },
  "POST /v1/ai/kill-switch/:id/release-requests": {
    access: "tenant",
    tag: "ai",
    summary: "Ask to release a kill switch: opens an approval request another administrator must decide",
    roles: AI_SUPERVISOR_ROLES,
    body: killSwitchReleaseRequestBodySchema,
    successStatus: 201,
    response: approvalRequestResponseSchema,
  },
  "POST /v1/platform/ai/kill-switch": {
    access: "platform",
    tag: "ai",
    summary: "Engage the global kill switch (platform operator only)",
    roles: [Role.PLATFORM_OPERATOR],
    body: engageKillSwitchBodySchema,
    response: killSwitchResponseSchema,
    successStatus: 201,
  },

  // Platform: coproperties and finance
  "GET /v1/platform/coproperties": {
    access: "platform",
    tag: "platform-coproperties",
    summary: "List coproperties across the platform",
    roles: [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT, Role.PLATFORM_COMPLIANCE],
    query: platformCopropertiesQuerySchema,
    response: platformCopropertiesResponseSchema,
  },
  "GET /v1/platform/finance/coproperties": {
    access: "platform",
    tag: "platform-finance",
    summary: "List coproperties for platform finance",
    roles: [Role.PLATFORM_FINANCE],
    query: financeCopropertiesQuerySchema,
    response: financeCopropertiesResponseSchema,
  },
  "GET /v1/platform/finance/invoices": {
    access: "platform",
    tag: "platform-finance",
    summary: "List platform invoices",
    roles: [Role.PLATFORM_FINANCE, Role.PLATFORM_OPERATOR, Role.PLATFORM_COMPLIANCE],
    query: invoicesListQuerySchema,
    response: invoicesListResponseSchema,
  },
  "POST /v1/platform/finance/invoices": {
    access: "platform",
    tag: "platform-finance",
    summary: "Issue a platform invoice",
    roles: [Role.PLATFORM_FINANCE],
    body: issueInvoiceBodySchema,
    response: issueInvoiceResponseSchema,
    successStatus: 201,
  },
  "POST /v1/platform/finance/credit-notes": {
    access: "platform",
    tag: "platform-finance",
    summary: "Issue a credit note",
    roles: [Role.PLATFORM_FINANCE],
    body: creditNoteBodySchema,
    response: creditNoteResponseSchema,
    successStatus: 201,
  },
  "GET /v1/platform/finance/mrr": {
    access: "platform",
    tag: "platform-finance",
    summary: "Read monthly recurring revenue",
    roles: [Role.PLATFORM_FINANCE, Role.PLATFORM_OPERATOR],
    query: mrrQuerySchema,
    response: mrrResponseSchema,
  },

  // Platform: clients
  "GET /v1/platform/clients": {
    access: "platform",
    tag: "platform-clients",
    summary: "List platform clients",
    roles: [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT, Role.PLATFORM_FINANCE, Role.PLATFORM_COMPLIANCE],
    query: clientsListQuerySchema,
    response: clientsListResponseSchema,
  },
  "GET /v1/platform/clients/:id": {
    access: "platform",
    tag: "platform-clients",
    summary: "Get a platform client",
    roles: [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT, Role.PLATFORM_FINANCE, Role.PLATFORM_COMPLIANCE],
    response: clientResponseSchema,
  },
  "POST /v1/platform/clients/:id/suspend": {
    access: "platform",
    tag: "platform-clients",
    summary: "Suspend a platform client",
    roles: [Role.PLATFORM_OPERATOR],
    body: clientStatusBodySchema,
    response: clientStatusResponseSchema,
  },
  "POST /v1/platform/clients/:id/reactivate": {
    access: "platform",
    tag: "platform-clients",
    summary: "Reactivate a platform client",
    roles: [Role.PLATFORM_OPERATOR],
    body: clientStatusBodySchema,
    response: clientStatusResponseSchema,
  },

  // Platform: sales
  "POST /v1/public/pilot-leads": {
    access: "public",
    tag: "platform-sales",
    summary: "Submit a pilot request from the public site (consent recorded, rate limited, CORS only for MARKETING_ORIGIN)",
  },
  "POST /v1/platform/sales/leads": {
    access: "platform",
    tag: "platform-sales",
    summary: "Create a sales lead",
    roles: [Role.PLATFORM_SALES, Role.PLATFORM_OPERATOR],
    body: salesLeadCreateBodySchema,
    response: salesLeadCreatedSchema,
    successStatus: 201,
  },
  "PATCH /v1/platform/sales/leads/:id/stage": {
    access: "platform",
    tag: "platform-sales",
    summary: "Move a sales lead to another stage",
    roles: [Role.PLATFORM_SALES],
    body: salesLeadStageBodySchema,
    response: salesLeadStageChangedSchema,
  },
  "POST /v1/platform/sales/leads/:id/won": {
    access: "platform",
    tag: "platform-sales",
    summary: "Mark a sales lead as won",
    roles: [Role.PLATFORM_SALES],
    body: salesLeadWinBodySchema,
    response: salesLeadWonSchema,
    successStatus: 201,
  },
  "GET /v1/platform/sales/pipeline": {
    access: "platform",
    tag: "platform-sales",
    summary: "Read the sales pipeline",
    roles: [Role.PLATFORM_SALES, Role.PLATFORM_OPERATOR, Role.PLATFORM_FINANCE],
    query: salesPipelineQuerySchema,
    response: salesPipelineSchema,
  },
  "POST /v1/platform/sales/leads/:id/proposals": {
    access: "platform",
    tag: "platform-sales",
    summary: "Create a proposal for a sales lead",
    roles: [Role.PLATFORM_SALES],
    body: salesProposalCreateBodySchema,
    response: salesProposalCreatedSchema,
    successStatus: 201,
  },
  "GET /v1/platform/sales/leads/:id/proposals": {
    access: "platform",
    tag: "platform-sales",
    summary: "List proposals for a sales lead",
    roles: [Role.PLATFORM_SALES, Role.PLATFORM_OPERATOR, Role.PLATFORM_FINANCE],
    response: salesProposalListSchema,
  },
  "PATCH /v1/platform/sales/proposals/:id/status": {
    access: "platform",
    tag: "platform-sales",
    summary: "Change the status of a proposal",
    roles: [Role.PLATFORM_SALES],
    body: salesProposalStatusBodySchema,
    response: salesProposalStatusChangedSchema,
  },
  "POST /v1/platform/sales/leads/:id/contact-reveal": {
    access: "platform",
    tag: "platform-sales",
    summary: "Reveal contact details of a sales lead",
    roles: [Role.PLATFORM_SALES],
    body: salesContactRevealBodySchema,
    response: salesContactRevealSchema,
  },

  // Platform: onboarding
  "POST /v1/platform/onboarding/runs": {
    access: "platform",
    tag: "platform-onboarding",
    summary: "Start an onboarding run",
    roles: [Role.PLATFORM_OPERATOR],
    body: onboardingRunStartBodySchema,
    response: onboardingRunStartedSchema,
    successStatus: 201,
  },
  "GET /v1/platform/onboarding/runs/:id": {
    access: "platform",
    tag: "platform-onboarding",
    summary: "Get an onboarding run",
    roles: [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT],
    response: onboardingRunDetailSchema,
  },
  "POST /v1/platform/onboarding/runs/:id/steps/:code/retry": {
    access: "platform",
    tag: "platform-onboarding",
    summary: "Retry an onboarding step",
    roles: [Role.PLATFORM_OPERATOR],
    noBody: true,
    response: onboardingStepRetriedSchema,
  },
  "POST /v1/platform/onboarding/runs/:id/checklist/:item": {
    access: "platform",
    tag: "platform-onboarding",
    summary: "Mark an onboarding checklist item",
    roles: [Role.PLATFORM_OPERATOR],
    noBody: true,
    response: onboardingChecklistItemSchema,
  },
  "POST /v1/platform/onboarding/runs/:id/ready": {
    access: "platform",
    tag: "platform-onboarding",
    summary: "Mark an onboarding run as ready",
    roles: [Role.PLATFORM_OPERATOR],
    noBody: true,
    response: onboardingRunReadySchema,
  },

  // Platform: ops, compliance, support
  "GET /v1/platform/ops/health": {
    access: "platform",
    tag: "platform-ops",
    summary: "Read platform health",
    roles: [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT, Role.PLATFORM_COMPLIANCE],
    response: platformHealthSchema,
  },
  "POST /v1/platform/ops/incidents": {
    access: "platform",
    tag: "platform-ops",
    summary: "Open a platform incident",
    roles: [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT],
    body: openIncidentBodySchema,
    response: openIncidentResponseSchema,
    successStatus: 201,
  },
  "PATCH /v1/platform/ops/incidents/:id": {
    access: "platform",
    tag: "platform-ops",
    summary: "Move a platform incident to another status",
    roles: [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT],
    body: moveIncidentBodySchema,
    response: moveIncidentResponseSchema,
  },
  "PATCH /v1/platform/ops/flags/:key": {
    access: "platform",
    tag: "platform-ops",
    summary: "Set a feature flag",
    roles: [Role.PLATFORM_OPERATOR],
    body: setFlagBodySchema,
    response: setFlagResponseSchema,
  },
  "POST /v1/platform/ops/jobs/:code/retry": {
    access: "platform",
    tag: "platform-ops",
    summary: "Retry a background job",
    roles: [Role.PLATFORM_OPERATOR],
    noBody: true,
    response: retryJobResponseSchema,
    successStatus: 201,
  },
  "GET /v1/platform/compliance/support-sessions": {
    access: "platform",
    tag: "platform-compliance",
    summary: "List support sessions for compliance review",
    roles: [Role.PLATFORM_COMPLIANCE],
    query: complianceSupportSessionsQuerySchema,
    response: complianceSupportSessionsResponseSchema,
  },
  "POST /v1/platform/support-sessions": {
    access: "platform",
    tag: "platform-support",
    summary: "Start a support session on a coproperty",
    roles: [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT],
    body: startSupportSessionBodySchema,
    response: startSupportSessionResponseSchema,
    successStatus: 201,
  },

  // Procurement (M43 vendor portal). The public token travels in the X-Vendor-Token header, never in the path (B3).
  // Every M43 route declares its response; GET routes declare their query (strict and empty when it takes none) and
  // POST routes declare their body. Header parameters document the credential and the Idempotency-Key.
  "GET /v1/public/vendor-bids/lookup": {
    access: "public",
    tag: "procurement",
    summary: "Read a vendor invitation by its token (X-Vendor-Token): scope and closing date",
    query: vendorNoQuerySchema,
    response: vendorInvitationPublicSchema,
    headers: [VENDOR_TOKEN_PARAM],
  },
  "POST /v1/public/vendor-bids/submit": {
    access: "public",
    tag: "procurement",
    summary: "Submit a sealed bid with the invitation token (X-Vendor-Token, Idempotency-Key); 409 once the link is used",
    body: vendorBidSubmitBodySchema,
    response: vendorBidSubmittedSchema,
    successStatus: 201,
    headers: [VENDOR_TOKEN_PARAM, IDEMPOTENCY_KEY_PARAM],
  },
  "POST /v1/vendor-invitations": {
    access: "tenant",
    tag: "procurement",
    summary: "Issue a vendor invitation (admin_ph); the clear token is returned once",
    roles: [Role.ADMIN_PH],
    body: vendorInvitationCreateBodySchema,
    response: vendorInvitationIssuedSchema,
    successStatus: 201,
  },
  "POST /v1/vendor-bids/:id/opening": {
    access: "tenant",
    tag: "procurement",
    summary: "Request the opening of a sealed bid (opener A, Idempotency-Key); pending for 24 h. 200 when replayed",
    roles: [Role.PRESIDENTE_CONSEJO, Role.SECRETARIO_CONSEJO],
    body: vendorBidOpeningRequestBodySchema,
    response: vendorBidOpeningApprovalSchema,
    successStatus: 201,
    headers: [IDEMPOTENCY_KEY_PARAM],
  },
  "POST /v1/vendor-bids/:id/opening/countersign": {
    access: "tenant",
    tag: "procurement",
    summary: "Countersign a pending opening in the countersigner's own session (opener B); opens the bid",
    roles: [Role.PRESIDENTE_CONSEJO, Role.SECRETARIO_CONSEJO],
    body: vendorBidOpeningCountersignBodySchema,
    response: vendorBidOpenedSchema,
  },
  "GET /v1/vendor-bids": {
    access: "tenant",
    tag: "procurement",
    summary: "List opened bids (status=opened, the default) or pending opening approvals (status=pending_opening)",
    roles: [Role.ADMIN_PH, Role.PRESIDENTE_CONSEJO, Role.SECRETARIO_CONSEJO, Role.ACCOUNTANT, Role.REVISOR_FISCAL],
    query: vendorBidsListQuerySchema,
    response: vendorBidsListSchema,
  },

  // Better Auth
  "ALL /api/auth/*": { access: "delegated", tag: "auth", summary: "Handle Better Auth requests" },

  // Payments (Wompi)
  "GET /v1/payments/wompi/merchant-config": {
    access: "public",
    tag: "payments",
    summary: "Read the Wompi merchant acceptance configuration",
    response: wompiMerchantConfigSchema,
  },
  "POST /v1/payments/wompi/checkout-signature": {
    access: "tenant",
    tag: "payments",
    summary: "Sign a Wompi checkout for a stored payment intent",
    body: wompiCheckoutSignatureBodySchema,
    // Amount and currency come from the payment intent of the caller's coproperty, never from the body.
    response: wompiCheckoutSignatureSchema,
  },
  "POST /v1/webhooks/wompi": {
    access: "secret",
    tag: "payments",
    summary: "Receive a Wompi event webhook",
    body: wompiWebhookBodySchema,
    response: wompiWebhookResponseSchema,
  },

  // Agents and OpenBot: well-known metadata, OAuth stubs, MCP, tools
  "GET /.well-known/oauth-protected-resource/mcp": {
    access: "public",
    tag: "agents",
    summary: "Read the MCP protected resource metadata",
    response: protectedResourceMetadataSchema,
  },
  "GET /.well-known/oauth-authorization-server": {
    access: "public",
    tag: "agents",
    summary: "Read the OAuth authorization server metadata",
    // No authorization server is configured: 501 is the only answer.
    response: oauthNotReadySchema,
    successStatus: 501,
  },
  "GET /.well-known/gestiaph-mcp-client.json": {
    access: "public",
    tag: "agents",
    summary: "Read the MCP client metadata",
    response: mcpClientMetadataSchema,
  },
  "GET /.well-known/agent-card.json": {
    access: "public",
    tag: "agents",
    summary: "Read the agent card",
    response: agentCardSchema,
  },
  "POST /v1/agents/mcp": {
    access: "public",
    tag: "agents",
    summary: "Send a JSON-RPC message to the MCP endpoint",
    body: mcpJsonRpcBodySchema,
    response: mcpJsonRpcResponseSchema,
  },
  "GET /v1/agents/mcp": {
    access: "tenant",
    tag: "agents",
    summary: "Open the MCP event stream or read its discovery hint",
    response: mcpGetHintSchema,
  },
  "POST /v1/agents/oauth/authorize": {
    access: "public",
    tag: "agents",
    summary: "Start an OAuth authorization (not configured)",
    noBody: true,
    response: oauthNotReadySchema,
    successStatus: 501,
  },
  "POST /v1/agents/oauth/token": {
    access: "public",
    tag: "agents",
    summary: "Exchange an OAuth code (not configured)",
    noBody: true,
    response: oauthNotReadySchema,
    successStatus: 501,
  },
  "POST /v1/agents/oauth/register": {
    access: "public",
    tag: "agents",
    summary: "Register an OAuth client (not configured)",
    noBody: true,
    response: oauthNotReadySchema,
    successStatus: 501,
  },
  "POST /v1/agents/tool/:toolId": {
    access: "tenant",
    tag: "agents",
    summary: "Invoke an agent tool",
    body: toolInvokeBodySchema,
    response: toolInvokeResponseSchema,
  },
  "POST /v1/integrations/openbot/mcp": {
    access: "public",
    tag: "openbot",
    summary: "Send a JSON-RPC message to the OpenBot MCP endpoint",
    body: mcpJsonRpcBodySchema,
    response: mcpJsonRpcResponseSchema,
  },
  "GET /v1/integrations/openbot/mcp": {
    access: "tenant",
    tag: "openbot",
    summary: "Open the OpenBot MCP event stream or read its discovery hint",
    response: mcpGetHintSchema,
  },
  "POST /v1/integrations/openbot/oauth/authorize": {
    access: "public",
    tag: "openbot",
    summary: "Start an OpenBot OAuth authorization (not configured)",
    noBody: true,
    response: oauthNotReadySchema,
    successStatus: 501,
  },
  "POST /v1/integrations/openbot/oauth/token": {
    access: "public",
    tag: "openbot",
    summary: "Exchange an OpenBot OAuth code (not configured)",
    noBody: true,
    response: oauthNotReadySchema,
    successStatus: 501,
  },
  "POST /v1/integrations/openbot/oauth/register": {
    access: "public",
    tag: "openbot",
    summary: "Register an OpenBot OAuth client (not configured)",
    noBody: true,
    response: oauthNotReadySchema,
    successStatus: 501,
  },
  "POST /v1/integrations/openbot/tool/:toolId": {
    access: "tenant",
    tag: "openbot",
    summary: "Invoke an OpenBot tool",
    body: toolInvokeBodySchema,
    response: toolInvokeResponseSchema,
  },
  "DELETE /v1/documents/assets/:id": {
  	access: "tenant",
  	tag: "documents",
  	summary: "Soft-delete a document asset (versions and logs are kept)",
  	roles: DOCUMENT_ARCHIVE_ROLES,
  	successStatus: 204,
  },
  "GET /v1/documents/assets": {
  	access: "tenant",
  	tag: "documents",
  	summary: "List document assets visible to the caller",
  	roles: DOCUMENT_READ_ROLES,
  	query: documentAssetsQuerySchema,
  	response: documentAssetsListSchema,
  },
  "GET /v1/documents/assets/:id": {
  	access: "tenant",
  	tag: "documents",
  	summary: "Get a document asset with its current version",
  	roles: DOCUMENT_READ_ROLES,
  	response: documentAssetResponseSchema,
  },
  "GET /v1/documents/assets/:id/access-log": {
  	access: "tenant",
  	tag: "documents",
  	summary: "List the access log of a document asset",
  	roles: DOCUMENT_LOG_ROLES,
  	query: documentPagingQuerySchema,
  	response: documentAccessLogListSchema,
  },
  "GET /v1/documents/assets/:id/download": {
  	access: "tenant",
  	tag: "documents",
  	summary: "Issue a single-use signed download URL for the current version",
  	roles: DOCUMENT_READ_ROLES,
  	response: documentDownloadResponseSchema,
  },
  "GET /v1/documents/files/:coproperty_id/:grant_id": {
  	access: "public",
  	tag: "documents",
  	summary: "Serve the bytes of a single-use signed download URL",
  	responseContentType: "application/octet-stream",
  },
  "GET /v1/documents/folders": {
  	access: "tenant",
  	tag: "documents",
  	summary: "List document folders visible to the caller",
  	roles: DOCUMENT_READ_ROLES,
  	response: documentFoldersListSchema,
  },
  "GET /v1/fraud/holds": {
  	access: "tenant",
  	tag: "fraud",
  	summary: "List the held acts of the coproperty, newest first",
  	roles: FRAUD_ROUTE_ROLES.read_holds,
  	query: fraudHoldsQuerySchema,
  	response: fraudHoldsListSchema,
  },
  "GET /v1/fraud/holds/:id": {
  	access: "tenant",
  	tag: "fraud",
  	summary: "Read one held act",
  	roles: FRAUD_ROUTE_ROLES.read_holds,
  	response: fraudHoldSchema,
  },
  "POST /v1/documents/assets": {
  	access: "tenant",
  	tag: "documents",
  	summary:
  		"Upload a document as a new asset (multipart, idempotent with Idempotency-Key)",
  	roles: DOCUMENT_EDIT_ROLES,
  	body: documentUploadFormSchema,
  	bodyContentType: "multipart/form-data",
  	response: documentAssetResponseSchema,
  	successStatus: 201,
  },
  "POST /v1/documents/assets/:id/approve": {
  	access: "tenant",
  	tag: "documents",
  	summary: "Approve an asset in review with an approval envelope",
  	roles: DOCUMENT_APPROVE_ROLES,
  	body: documentApproveBodySchema,
  	response: documentAssetResponseSchema,
  },
  "POST /v1/documents/assets/:id/archive": {
  	access: "tenant",
  	tag: "documents",
  	summary: "Archive a document asset",
  	roles: DOCUMENT_ARCHIVE_ROLES,
  	response: documentAssetResponseSchema,
    noBody: true,
  },
  "POST /v1/documents/assets/:id/publish": {
  	access: "tenant",
  	tag: "documents",
  	summary: "Publish an approved version to residents",
  	roles: DOCUMENT_PUBLISH_ROLES,
  	body: documentPublishBodySchema,
  	response: documentPublicationResponseSchema,
  	successStatus: 201,
  },
  "POST /v1/documents/assets/:id/return-draft": {
  	access: "tenant",
  	tag: "documents",
  	summary: "Return an asset in review to draft",
  	roles: DOCUMENT_EDIT_ROLES,
  	response: documentAssetResponseSchema,
    noBody: true,
  },
  "POST /v1/documents/assets/:id/signature-requests": {
  	access: "tenant",
  	tag: "documents",
  	summary:
  		"Request an e-signature envelope (closed gate: refused until M36 exists)",
  	roles: [Role.ADMIN_PH],
    noBody: true,
    response: signatureFlowUnavailableSchema,
    successStatus: 501,
  },
  "POST /v1/documents/assets/:id/submit-review": {
  	access: "tenant",
  	tag: "documents",
  	summary: "Send a draft asset to review",
  	roles: DOCUMENT_EDIT_ROLES,
  	response: documentAssetResponseSchema,
    noBody: true,
  },
  "POST /v1/documents/assets/:id/versions": {
  	access: "tenant",
  	tag: "documents",
  	summary:
  		"Upload a new version of a document asset (multipart, idempotent with Idempotency-Key)",
  	roles: DOCUMENT_EDIT_ROLES,
  	body: documentUploadFormSchema,
  	bodyContentType: "multipart/form-data",
  	response: documentVersionResponseSchema,
  	successStatus: 201,
  },
  "POST /v1/documents/drive-links": {
  	access: "tenant",
  	tag: "documents",
  	summary: "Link a document to Google Drive (not connected: always refused)",
  	roles: [Role.DIRECTOR],
    noBody: true,
    response: driveLinkRefusedSchema,
    successStatus: 409,
  },
  "POST /v1/fraud/assessments": {
  	access: "tenant",
  	tag: "fraud",
  	summary:
  		"Evaluate an act before it takes effect (rules floor plus AI risk); holds it when either says so. Requires Idempotency-Key",
  	roles: FRAUD_ROUTE_ROLES.evaluate,
  	body: fraudAssessmentBodySchema,
  	response: fraudAssessmentResponseSchema,
  	successStatus: 201,
  },
  "POST /v1/fraud/holds/:id/reject": {
  	access: "tenant",
  	tag: "fraud",
  	summary: "Reject a held act so it does not take effect (human only)",
  	roles: FRAUD_ROUTE_ROLES.reject,
  	body: fraudHoldRejectBodySchema,
  	response: fraudHoldSchema,
  },
  "POST /v1/fraud/holds/:id/release": {
  	access: "tenant",
  	tag: "fraud",
  	summary:
  		"Release a held act after its council vote is approved (human only; not the proposer)",
  	roles: FRAUD_ROUTE_ROLES.release,
  	body: fraudHoldReleaseBodySchema,
  	response: fraudHoldSchema,
  },
};
