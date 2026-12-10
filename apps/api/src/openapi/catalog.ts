import { Role } from "../auth/roles.ts";
import { COUNCIL_SHELL_ROLES, FISCAL_OVERSIGHT_ROLES } from "../auth/roles.ts";
import { activeCopropertyBodySchema, acceptInvitationBodySchema, createInvitationBodySchema } from "@gestiaph/contracts/tenant";
import { obligationsListSchema, pqrsListSchema } from "@gestiaph/contracts/operations";
import { councilDashboardSummarySchema } from "@gestiaph/contracts/council";
import { approvalsListSchema, rendicionStatusSchema } from "@gestiaph/contracts/governance";
import { commonAreasListSchema, reservationsListSchema } from "@gestiaph/contracts/reservations";
import { workTasksListSchema } from "@gestiaph/contracts/workforce";
import { securityIncidentsListSchema } from "@gestiaph/contracts/security";
import {
  documentAccessLogListSchema,
  documentApproveBodySchema,
  documentAssetResponseSchema,
  documentAssetsListSchema,
  documentAssetsQuerySchema,
  documentDownloadResponseSchema,
  documentFoldersListSchema,
  documentPagingQuerySchema,
  documentPublicationResponseSchema,
  documentPublishBodySchema,
  documentUploadFormSchema,
  documentVersionResponseSchema,
} from "@gestiaph/contracts/documents";
import {
  insurancePolicyAssetLinkedSchema,
  insuranceClaimCreatedSchema,
  insuranceClaimDocumentBodySchema,
  insuranceClaimDocumentCreatedSchema,
  insuranceClaimListSchema,
  insuranceClaimPaymentBodySchema,
  insuranceClaimPaymentCreatedSchema,
  insuranceClaimPayeeBodySchema,
  insuranceClaimResponseSchema,
  insuranceClaimCreateSchema,
  insuranceClaimStatusBodySchema,
  insuranceClaimsQuerySchema,
  insuranceCommissionBodySchema,
  insurancePoliciesQuerySchema,
  insurancePolicyAssetLinkSchema,
  insurancePolicyCancelSchema,
  insurancePolicyCreateSchema,
  insurancePolicyCreatedSchema,
  insurancePolicyListSchema,
  insurancePolicyRenewalSchema,
  insurancePolicyResponseSchema,
  insuranceRiskItemBodySchema,
  insuranceRiskItemListSchema,
  insuranceRiskItemResponseSchema,
  insuranceRiskItemsQuerySchema,
} from "@gestiaph/contracts/insurance";
import {
  nasApiKeyRotatedSchema,
  nasCreateBodySchema,
  nasCreatedSchema,
  nasRadiusSecretRotatedSchema,
  radiusAuthorizeBodySchema,
  radiusAuthorizeResponseSchema,
} from "@gestiaph/contracts/wifi-nas";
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

/** M26 (spec §3): policies and expiry dates, and the council may read them. Residents never do. */
const INSURANCE_POLICY_READ_ROLES = [
  Role.ADMIN_PH,
  Role.DIRECTOR,
  Role.ACCOUNTANT,
  Role.REVISOR_FISCAL,
  ...COUNCIL_SHELL_ROLES,
] as const;
/** M26: create and edit policies, open claims, pay and edit the risk matrix: admin_ph and director only. */
const INSURANCE_WRITE_ROLES = [Role.ADMIN_PH, Role.DIRECTOR] as const;
/** M26 claims: admin_ph, director and the council (spec §3). Accountant and fiscal reviewer do not read claims. */
const INSURANCE_CLAIM_READ_ROLES = [Role.ADMIN_PH, Role.DIRECTOR, ...COUNCIL_SHELL_ROLES] as const;
/** M26 risk matrix: admin_ph, director, council and fiscal reviewer (D-7: residents excluded). */
const INSURANCE_RISK_READ_ROLES = [Role.ADMIN_PH, Role.DIRECTOR, Role.REVISOR_FISCAL, ...COUNCIL_SHELL_ROLES] as const;

/** Upload, new version and submit or return for review: admin_ph and secretario_consejo, plus accountant for FIN. */
const DOCUMENT_EDIT_ROLES = [Role.ADMIN_PH, Role.SECRETARIO_CONSEJO, Role.ACCOUNTANT] as const;

/** Approval of a document in review: the council members who vote (the treasurer approves FIN only). */
const DOCUMENT_APPROVE_ROLES = [Role.PRESIDENTE_CONSEJO, Role.CONSEJERO, Role.TESORERO_CONSEJO] as const;

/** Publication of an approved version. */
const DOCUMENT_PUBLISH_ROLES = [Role.SECRETARIO_CONSEJO, Role.DIRECTOR, Role.ADMIN_PH] as const;

/** Archive and soft delete of an asset. */
const DOCUMENT_ARCHIVE_ROLES = [Role.DIRECTOR, Role.ADMIN_PH] as const;

/** Reader of the document access log. */
const DOCUMENT_LOG_ROLES = [Role.DIRECTOR, Role.REVISOR_FISCAL] as const;

/** Roles that may read or write wifi resident credentials. */
const RESIDENT_ROLES = [Role.RESIDENTE, Role.COPROPIETARIO] as const;

/** Roles that may read the on-call list (writes stay admin_ph). */
const ONCALL_READ_ROLES = [Role.ADMIN_PH, Role.PORTERIA, Role.STAFF, ...COUNCIL_SHELL_ROLES] as const;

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
  "GET /v1/me": { access: "session", tag: "tenant", summary: "Return the authenticated user" },
  "GET /v1/session/memberships": { access: "session", tag: "tenant", summary: "List the caller's coproperty memberships" },
  "POST /v1/session/active-coproperty": {
    access: "session",
    tag: "tenant",
    summary: "Set the active coproperty for the session",
    body: activeCopropertyBodySchema,
  },
  "POST /v1/memberships/invitations": {
    access: "tenant",
    tag: "tenant",
    summary: "Invite a user to a coproperty with roles",
    roles: [Role.ADMIN_PH],
    body: createInvitationBodySchema,
  },
  "POST /v1/memberships/invitations/accept": {
    access: "session",
    tag: "tenant",
    summary: "Accept a coproperty invitation",
    body: acceptInvitationBodySchema,
  },
  "GET /v1/tenant/ping": { access: "tenant", tag: "tenant", summary: "Check tenant context and RLS scope" },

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
  },
  "GET /v1/obligations": {
    access: "tenant",
    tag: "obligations",
    summary: "List legal and regulatory obligations",
    roles: [...COUNCIL_SHELL_ROLES, ...FISCAL_OVERSIGHT_ROLES, Role.ADMIN_PH],
    response: obligationsListSchema,
  },

  // Calls and security alerts
  "POST /v1/calls/token": {
    access: "tenant",
    tag: "calls",
    summary: "Mint a LiveKit join token for a room",
    roles: CALL_TOKEN_ROLES,
  },
  "GET /v1/calls/walkie/channels": {
    access: "tenant",
    tag: "calls",
    summary: "List walkie-talkie channels",
    roles: [Role.PORTERIA, Role.STAFF, Role.ADMIN_PH],
  },
  "POST /v1/calls/walkie/channels": {
    access: "tenant",
    tag: "calls",
    summary: "Create a walkie-talkie channel",
    roles: [Role.ADMIN_PH],
  },
  "POST /v1/calls/recording/consent": {
    access: "tenant",
    tag: "calls",
    summary: "Record a participant's consent to assembly recording",
    roles: [Role.SECRETARIO_CONSEJO, Role.COPROPIETARIO, Role.RESIDENTE, Role.ADMIN_PH],
  },
  "POST /v1/calls/recording/start": {
    access: "tenant",
    tag: "calls",
    summary: "Start an assembly recording once all participants consented",
    roles: [Role.SECRETARIO_CONSEJO],
  },
  "POST /v1/livekit/webhook": {
    access: "secret",
    tag: "calls",
    summary: "Receive a signed LiveKit server webhook",
  },
  "POST /v1/security/alerts": {
    access: "tenant",
    tag: "security",
    summary: "Raise a panic alert or an emergency broadcast",
  },

  // PQRS
  "GET /v1/pqrs": { access: "tenant", tag: "pqrs", summary: "List PQRS requests", roles: PQRS_READ_ROLES, response: pqrsListSchema },
  "POST /v1/pqrs": {
    access: "tenant",
    tag: "pqrs",
    summary: "Create a PQRS request",
    roles: [Role.ADMIN_PH, Role.RESIDENTE, Role.COPROPIETARIO],
  },
  "GET /v1/pqrs/:id": { access: "tenant", tag: "pqrs", summary: "Get a PQRS request", roles: PQRS_READ_ROLES },
  "PATCH /v1/pqrs/:id/status": {
    access: "tenant",
    tag: "pqrs",
    summary: "Change the status of a PQRS request",
    roles: [Role.ADMIN_PH, Role.STAFF],
  },

  // Directorio: units, persons, coefficients, imports
  "GET /v1/units": {
    access: "tenant",
    tag: "directorio",
    summary: "List units",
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
  "POST /v1/units": { access: "tenant", tag: "directorio", summary: "Create a unit", roles: [Role.ADMIN_PH, Role.DIRECTOR] },
  "PATCH /v1/units/:id": {
    access: "tenant",
    tag: "directorio",
    summary: "Update a unit",
    roles: [Role.ADMIN_PH, Role.DIRECTOR],
  },
  "GET /v1/persons": {
    access: "tenant",
    tag: "directorio",
    summary: "List persons of the coproperty",
    roles: [Role.ADMIN_PH, Role.DIRECTOR, ...COUNCIL_SHELL_ROLES],
  },
  "POST /v1/persons": { access: "tenant", tag: "directorio", summary: "Create a person", roles: [Role.ADMIN_PH] },
  "POST /v1/onboarding/imports": {
    access: "tenant",
    tag: "directorio",
    summary: "Import units in bulk during onboarding",
    roles: [Role.ADMIN_PH, Role.DIRECTOR],
  },
  "GET /v1/coefficients/current": {
    access: "tenant",
    tag: "directorio",
    summary: "Read the current coefficient version",
    roles: [Role.ADMIN_PH, Role.DIRECTOR, ...COUNCIL_SHELL_ROLES],
  },
  "POST /v1/coefficients/versions": {
    access: "tenant",
    tag: "directorio",
    summary: "Create a draft coefficient version",
    roles: [Role.ADMIN_PH],
  },
  "POST /v1/coefficients/versions/:id/publish": {
    access: "tenant",
    tag: "directorio",
    summary: "Publish a coefficient version",
    roles: [Role.ADMIN_PH],
  },

  // Operations: SAC, porteria, parcels, common areas, reservations, workforce, security incidents
  "GET /v1/sac/tickets": {
    access: "tenant",
    tag: "sac",
    summary: "List SAC tickets",
    roles: [Role.ADMIN_PH, Role.DIRECTOR, Role.STAFF],
  },
  "GET /v1/porteria/visitors": {
    access: "tenant",
    tag: "porteria",
    summary: "List visitors at the gatehouse",
    roles: [Role.PORTERIA, Role.ADMIN_PH],
  },
  "GET /v1/parcels/pending": {
    access: "tenant",
    tag: "parcels",
    summary: "List pending parcels",
    roles: [Role.PORTERIA, Role.ADMIN_PH],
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
  "POST /v1/reservations": {
    access: "tenant",
    tag: "reservations",
    summary: "Create a common-area reservation",
    roles: [Role.ADMIN_PH, Role.DIRECTOR, Role.RESIDENTE, Role.COPROPIETARIO],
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
  },

  // Wifi and RADIUS
  "GET /v1/wifi/credentials": {
    access: "tenant",
    tag: "wifi",
    summary: "List the caller's wifi credentials",
    roles: RESIDENT_ROLES,
  },
  "POST /v1/wifi/credentials": {
    access: "tenant",
    tag: "wifi",
    summary: "Create a wifi credential",
    roles: RESIDENT_ROLES,
  },
  "PUT /v1/wifi/credentials/:id/password": {
    access: "tenant",
    tag: "wifi",
    summary: "Change the password of a wifi credential",
    roles: RESIDENT_ROLES,
  },
  "DELETE /v1/wifi/credentials/:id": {
    access: "tenant",
    tag: "wifi",
    summary: "Revoke a wifi credential",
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
  "GET /v1/wifi/guest-password": {
    access: "tenant",
    tag: "wifi",
    summary: "Read the daily guest wifi password",
    roles: [Role.PORTERIA, Role.ADMIN_PH],
  },

  // Documents (M16): folders, assets, versions, review workflow, publication, downloads
  "GET /v1/documents/folders": {
    access: "tenant",
    tag: "documents",
    summary: "List document folders visible to the caller",
    roles: DOCUMENT_READ_ROLES,
    response: documentFoldersListSchema,
  },
  "POST /v1/documents/assets": {
    access: "tenant",
    tag: "documents",
    summary: "Upload a document as a new asset (multipart, idempotent with Idempotency-Key)",
    roles: DOCUMENT_EDIT_ROLES,
    body: documentUploadFormSchema,
    bodyContentType: "multipart/form-data",
    response: documentAssetResponseSchema,
    successStatus: 201,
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
  "DELETE /v1/documents/assets/:id": {
    access: "tenant",
    tag: "documents",
    summary: "Soft-delete a document asset (versions and logs are kept)",
    roles: DOCUMENT_ARCHIVE_ROLES,
    successStatus: 204,
  },
  "POST /v1/documents/assets/:id/versions": {
    access: "tenant",
    tag: "documents",
    summary: "Upload a new version of a document asset (multipart, idempotent with Idempotency-Key)",
    roles: DOCUMENT_EDIT_ROLES,
    body: documentUploadFormSchema,
    bodyContentType: "multipart/form-data",
    response: documentVersionResponseSchema,
    successStatus: 201,
  },
  "POST /v1/documents/assets/:id/submit-review": {
    access: "tenant",
    tag: "documents",
    summary: "Send a draft asset to review",
    roles: DOCUMENT_EDIT_ROLES,
    response: documentAssetResponseSchema,
  },
  "POST /v1/documents/assets/:id/return-draft": {
    access: "tenant",
    tag: "documents",
    summary: "Return an asset in review to draft",
    roles: DOCUMENT_EDIT_ROLES,
    response: documentAssetResponseSchema,
  },
  "POST /v1/documents/assets/:id/approve": {
    access: "tenant",
    tag: "documents",
    summary: "Approve an asset in review with an approval envelope",
    roles: DOCUMENT_APPROVE_ROLES,
    body: documentApproveBodySchema,
    response: documentAssetResponseSchema,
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
  "POST /v1/documents/assets/:id/archive": {
    access: "tenant",
    tag: "documents",
    summary: "Archive a document asset",
    roles: DOCUMENT_ARCHIVE_ROLES,
    response: documentAssetResponseSchema,
  },
  "GET /v1/documents/assets/:id/download": {
    access: "tenant",
    tag: "documents",
    summary: "Issue a single-use signed download URL for the current version",
    roles: DOCUMENT_READ_ROLES,
    response: documentDownloadResponseSchema,
  },
  "GET /v1/documents/assets/:id/access-log": {
    access: "tenant",
    tag: "documents",
    summary: "List the access log of a document asset",
    roles: DOCUMENT_LOG_ROLES,
    query: documentPagingQuerySchema,
    response: documentAccessLogListSchema,
  },
  "POST /v1/documents/assets/:id/signature-requests": {
    access: "tenant",
    tag: "documents",
    summary: "Request an e-signature envelope (closed gate: refused until M36 exists)",
    roles: [Role.ADMIN_PH],
  },
  "POST /v1/documents/drive-links": {
    access: "tenant",
    tag: "documents",
    summary: "Link a document to Google Drive (not connected: always refused)",
    roles: [Role.DIRECTOR],
  },
  "GET /v1/documents/files/:coproperty_id/:grant_id": {
    access: "public",
    tag: "documents",
    summary: "Serve the bytes of a single-use signed download URL",
    responseContentType: "application/octet-stream",
  },

  // Seguros y riesgos (M26): policies, renewals, claims, payments, risk matrix. Money routes carry Idempotency-Key.
  "GET /v1/insurance/policies": {
    access: "tenant",
    tag: "insurance",
    summary: "List insurance policies with their RN-9 state (cursor paging)",
    roles: INSURANCE_POLICY_READ_ROLES,
    query: insurancePoliciesQuerySchema,
    response: insurancePolicyListSchema,
  },
  "POST /v1/insurance/policies": {
    access: "tenant",
    tag: "insurance",
    summary: "Register an insurance policy (Idempotency-Key required; replays by key)",
    roles: INSURANCE_WRITE_ROLES,
    body: insurancePolicyCreateSchema,
    response: insurancePolicyCreatedSchema,
    successStatus: 201,
  },
  "GET /v1/insurance/policies/:id": {
    access: "tenant",
    tag: "insurance",
    summary: "Read one policy with its linked assets and alert history",
    roles: INSURANCE_POLICY_READ_ROLES,
    response: insurancePolicyResponseSchema,
  },
  "POST /v1/insurance/policies/:id/renewals": {
    access: "tenant",
    tag: "insurance",
    summary: "Renew a policy as a new record, with an approved council acta (Idempotency-Key required; replays by key)",
    roles: INSURANCE_WRITE_ROLES,
    body: insurancePolicyRenewalSchema,
    response: insurancePolicyCreatedSchema,
    successStatus: 201,
  },
  "POST /v1/insurance/policies/:id/cancel": {
    access: "tenant",
    tag: "insurance",
    summary: "Cancel a policy from today, with an approved council acta",
    roles: INSURANCE_WRITE_ROLES,
    body: insurancePolicyCancelSchema,
    response: insurancePolicyCreatedSchema,
  },
  "POST /v1/insurance/policies/:id/assets": {
    access: "tenant",
    tag: "insurance",
    summary: "Link an M23 asset to a policy",
    roles: INSURANCE_WRITE_ROLES,
    body: insurancePolicyAssetLinkSchema,
    response: insurancePolicyAssetLinkedSchema,
    successStatus: 201,
  },
  "POST /v1/insurance/policies/:id/commissions": {
    access: "tenant",
    tag: "insurance",
    summary: "Record a brokerage commission (blocked until decision D-2: always 409 commission_blocked)",
    roles: INSURANCE_WRITE_ROLES,
    body: insuranceCommissionBodySchema,
    response: insurancePolicyCreatedSchema,
  },
  "GET /v1/insurance/claims": {
    access: "tenant",
    tag: "insurance",
    summary: "List claims, optionally for one policy (cursor paging)",
    roles: INSURANCE_CLAIM_READ_ROLES,
    query: insuranceClaimsQuerySchema,
    response: insuranceClaimListSchema,
  },
  "POST /v1/insurance/claims": {
    access: "tenant",
    tag: "insurance",
    summary: "Open a claim against a policy in force on the loss date (Idempotency-Key required; replays by key)",
    roles: INSURANCE_WRITE_ROLES,
    body: insuranceClaimCreateSchema,
    response: insuranceClaimCreatedSchema,
    successStatus: 201,
  },
  "GET /v1/insurance/claims/:id": {
    access: "tenant",
    tag: "insurance",
    summary: "Read one claim with its documents and payment ledger",
    roles: INSURANCE_CLAIM_READ_ROLES,
    response: insuranceClaimResponseSchema,
  },
  "PATCH /v1/insurance/claims/:id/status": {
    access: "tenant",
    tag: "insurance",
    summary: "Move a claim to the state the insurer reports (transition table enforced)",
    roles: INSURANCE_WRITE_ROLES,
    body: insuranceClaimStatusBodySchema,
    response: insuranceClaimCreatedSchema,
  },
  "PATCH /v1/insurance/claims/:id/payee": {
    access: "tenant",
    tag: "insurance",
    summary: "Change the payee of a claim before any payment is recorded",
    roles: INSURANCE_WRITE_ROLES,
    body: insuranceClaimPayeeBodySchema,
    response: insuranceClaimCreatedSchema,
  },
  "POST /v1/insurance/claims/:id/payments": {
    access: "tenant",
    tag: "insurance",
    summary: "Record an insurer payment in the append-only ledger; needs a payee kind (Idempotency-Key required; replays by key)",
    roles: INSURANCE_WRITE_ROLES,
    body: insuranceClaimPaymentBodySchema,
    response: insuranceClaimPaymentCreatedSchema,
    successStatus: 201,
  },
  "POST /v1/insurance/claims/:id/documents": {
    access: "tenant",
    tag: "insurance",
    summary: "Attach an M16 document to a claim (claim, payment or appraisal)",
    roles: INSURANCE_WRITE_ROLES,
    body: insuranceClaimDocumentBodySchema,
    response: insuranceClaimDocumentCreatedSchema,
    successStatus: 201,
  },
  "GET /v1/insurance/risk-matrix-items": {
    access: "tenant",
    tag: "insurance",
    summary: "List risk matrix items ordered by review date (cursor paging)",
    roles: INSURANCE_RISK_READ_ROLES,
    query: insuranceRiskItemsQuerySchema,
    response: insuranceRiskItemListSchema,
  },
  "POST /v1/insurance/risk-matrix-items": {
    access: "tenant",
    tag: "insurance",
    summary: "Add a risk to the matrix (probability and impact on a 1 to 5 scale)",
    roles: INSURANCE_WRITE_ROLES,
    body: insuranceRiskItemBodySchema,
    response: insuranceRiskItemResponseSchema,
    successStatus: 201,
  },
  "PUT /v1/insurance/risk-matrix-items/:id": {
    access: "tenant",
    tag: "insurance",
    summary: "Replace the content of a risk matrix item",
    roles: INSURANCE_WRITE_ROLES,
    body: insuranceRiskItemBodySchema,
    response: insuranceRiskItemResponseSchema,
  },

  "GET /v1/oncall-contacts": {
    access: "tenant",
    tag: "oncall",
    summary: "List on-call contacts",
    roles: ONCALL_READ_ROLES,
  },
  "POST /v1/oncall-contacts": { access: "tenant", tag: "oncall", summary: "Create an on-call contact", roles: [Role.ADMIN_PH] },
  "PATCH /v1/oncall-contacts/:id": {
    access: "tenant",
    tag: "oncall",
    summary: "Update an on-call contact",
    roles: [Role.ADMIN_PH],
  },
  "DELETE /v1/oncall-contacts/:id": {
    access: "tenant",
    tag: "oncall",
    summary: "Delete an on-call contact",
    roles: [Role.ADMIN_PH],
  },

  // Platform: coproperties and finance
  "GET /v1/platform/coproperties": {
    access: "platform",
    tag: "platform-coproperties",
    summary: "List coproperties across the platform",
    roles: [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT, Role.PLATFORM_COMPLIANCE],
  },
  "GET /v1/platform/finance/coproperties": {
    access: "platform",
    tag: "platform-finance",
    summary: "List coproperties for platform finance",
    roles: [Role.PLATFORM_FINANCE],
  },
  "GET /v1/platform/finance/invoices": {
    access: "platform",
    tag: "platform-finance",
    summary: "List platform invoices",
    roles: [Role.PLATFORM_FINANCE, Role.PLATFORM_OPERATOR, Role.PLATFORM_COMPLIANCE],
  },
  "POST /v1/platform/finance/invoices": {
    access: "platform",
    tag: "platform-finance",
    summary: "Issue a platform invoice",
    roles: [Role.PLATFORM_FINANCE],
  },
  "POST /v1/platform/finance/credit-notes": {
    access: "platform",
    tag: "platform-finance",
    summary: "Issue a credit note",
    roles: [Role.PLATFORM_FINANCE],
  },
  "GET /v1/platform/finance/mrr": {
    access: "platform",
    tag: "platform-finance",
    summary: "Read monthly recurring revenue",
    roles: [Role.PLATFORM_FINANCE, Role.PLATFORM_OPERATOR],
  },

  // Platform: clients
  "GET /v1/platform/clients": {
    access: "platform",
    tag: "platform-clients",
    summary: "List platform clients",
    roles: [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT, Role.PLATFORM_FINANCE, Role.PLATFORM_COMPLIANCE],
  },
  "GET /v1/platform/clients/:id": {
    access: "platform",
    tag: "platform-clients",
    summary: "Get a platform client",
    roles: [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT, Role.PLATFORM_FINANCE, Role.PLATFORM_COMPLIANCE],
  },
  "POST /v1/platform/clients/:id/suspend": {
    access: "platform",
    tag: "platform-clients",
    summary: "Suspend a platform client",
    roles: [Role.PLATFORM_OPERATOR],
  },
  "POST /v1/platform/clients/:id/reactivate": {
    access: "platform",
    tag: "platform-clients",
    summary: "Reactivate a platform client",
    roles: [Role.PLATFORM_OPERATOR],
  },

  // Platform: sales
  "POST /v1/platform/sales/leads": {
    access: "platform",
    tag: "platform-sales",
    summary: "Create a sales lead",
    roles: [Role.PLATFORM_SALES, Role.PLATFORM_OPERATOR],
  },
  "PATCH /v1/platform/sales/leads/:id/stage": {
    access: "platform",
    tag: "platform-sales",
    summary: "Move a sales lead to another stage",
    roles: [Role.PLATFORM_SALES],
  },
  "POST /v1/platform/sales/leads/:id/won": {
    access: "platform",
    tag: "platform-sales",
    summary: "Mark a sales lead as won",
    roles: [Role.PLATFORM_SALES],
  },
  "GET /v1/platform/sales/pipeline": {
    access: "platform",
    tag: "platform-sales",
    summary: "Read the sales pipeline",
    roles: [Role.PLATFORM_SALES, Role.PLATFORM_OPERATOR, Role.PLATFORM_FINANCE],
  },
  "POST /v1/platform/sales/leads/:id/proposals": {
    access: "platform",
    tag: "platform-sales",
    summary: "Create a proposal for a sales lead",
    roles: [Role.PLATFORM_SALES],
  },
  "GET /v1/platform/sales/leads/:id/proposals": {
    access: "platform",
    tag: "platform-sales",
    summary: "List proposals for a sales lead",
    roles: [Role.PLATFORM_SALES, Role.PLATFORM_OPERATOR, Role.PLATFORM_FINANCE],
  },
  "PATCH /v1/platform/sales/proposals/:id/status": {
    access: "platform",
    tag: "platform-sales",
    summary: "Change the status of a proposal",
    roles: [Role.PLATFORM_SALES],
  },
  "POST /v1/platform/sales/leads/:id/contact-reveal": {
    access: "platform",
    tag: "platform-sales",
    summary: "Reveal contact details of a sales lead",
    roles: [Role.PLATFORM_SALES],
  },

  // Platform: onboarding
  "POST /v1/platform/onboarding/runs": {
    access: "platform",
    tag: "platform-onboarding",
    summary: "Start an onboarding run",
    roles: [Role.PLATFORM_OPERATOR],
  },
  "GET /v1/platform/onboarding/runs/:id": {
    access: "platform",
    tag: "platform-onboarding",
    summary: "Get an onboarding run",
    roles: [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT],
  },
  "POST /v1/platform/onboarding/runs/:id/steps/:code/retry": {
    access: "platform",
    tag: "platform-onboarding",
    summary: "Retry an onboarding step",
    roles: [Role.PLATFORM_OPERATOR],
  },
  "POST /v1/platform/onboarding/runs/:id/checklist/:item": {
    access: "platform",
    tag: "platform-onboarding",
    summary: "Mark an onboarding checklist item",
    roles: [Role.PLATFORM_OPERATOR],
  },
  "POST /v1/platform/onboarding/runs/:id/ready": {
    access: "platform",
    tag: "platform-onboarding",
    summary: "Mark an onboarding run as ready",
    roles: [Role.PLATFORM_OPERATOR],
  },

  // Platform: ops, compliance, support
  "GET /v1/platform/ops/health": {
    access: "platform",
    tag: "platform-ops",
    summary: "Read platform health",
    roles: [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT, Role.PLATFORM_COMPLIANCE],
  },
  "POST /v1/platform/ops/incidents": {
    access: "platform",
    tag: "platform-ops",
    summary: "Open a platform incident",
    roles: [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT],
  },
  "PATCH /v1/platform/ops/incidents/:id": {
    access: "platform",
    tag: "platform-ops",
    summary: "Move a platform incident to another status",
    roles: [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT],
  },
  "PATCH /v1/platform/ops/flags/:key": {
    access: "platform",
    tag: "platform-ops",
    summary: "Set a feature flag",
    roles: [Role.PLATFORM_OPERATOR],
  },
  "POST /v1/platform/ops/jobs/:code/retry": {
    access: "platform",
    tag: "platform-ops",
    summary: "Retry a background job",
    roles: [Role.PLATFORM_OPERATOR],
  },
  "GET /v1/platform/compliance/support-sessions": {
    access: "platform",
    tag: "platform-compliance",
    summary: "List support sessions for compliance review",
    roles: [Role.PLATFORM_COMPLIANCE],
  },
  "POST /v1/platform/support-sessions": {
    access: "platform",
    tag: "platform-support",
    summary: "Start a support session on a coproperty",
    roles: [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT],
  },

  // Procurement (public vendor bids)
  "GET /v1/public/vendor-bids/:token": {
    access: "public",
    tag: "procurement",
    summary: "Read a vendor bid by its public token",
  },

  // Better Auth
  "ALL /api/auth/*": { access: "delegated", tag: "auth", summary: "Handle Better Auth requests" },

  // Payments (Wompi)
  "GET /v1/payments/wompi/merchant-config": {
    access: "public",
    tag: "payments",
    summary: "Read the Wompi merchant acceptance configuration",
  },
  "POST /v1/payments/wompi/checkout-signature": {
    access: "secret",
    tag: "payments",
    summary: "Sign a Wompi checkout",
  },
  "POST /v1/webhooks/wompi": {
    access: "secret",
    tag: "payments",
    summary: "Receive a Wompi event webhook",
  },

  // Agents and OpenBot: well-known metadata, OAuth stubs, MCP, tools
  "GET /.well-known/oauth-protected-resource/mcp": {
    access: "public",
    tag: "agents",
    summary: "Read the MCP protected resource metadata",
  },
  "GET /.well-known/oauth-authorization-server": {
    access: "public",
    tag: "agents",
    summary: "Read the OAuth authorization server metadata",
  },
  "GET /.well-known/gestiaph-mcp-client.json": {
    access: "public",
    tag: "agents",
    summary: "Read the MCP client metadata",
  },
  "GET /.well-known/agent-card.json": { access: "public", tag: "agents", summary: "Read the agent card" },
  "POST /v1/agents/mcp": {
    access: "public",
    tag: "agents",
    summary: "Send a JSON-RPC message to the MCP endpoint",
  },
  "GET /v1/agents/mcp": {
    access: "tenant",
    tag: "agents",
    summary: "Open the MCP event stream or read its discovery hint",
  },
  "POST /v1/agents/oauth/authorize": { access: "public", tag: "agents", summary: "Start an OAuth authorization (not configured)" },
  "POST /v1/agents/oauth/token": { access: "public", tag: "agents", summary: "Exchange an OAuth code (not configured)" },
  "POST /v1/agents/oauth/register": { access: "public", tag: "agents", summary: "Register an OAuth client (not configured)" },
  "POST /v1/agents/tool/:toolId": { access: "tenant", tag: "agents", summary: "Invoke an agent tool" },
  "POST /v1/integrations/openbot/mcp": {
    access: "public",
    tag: "openbot",
    summary: "Send a JSON-RPC message to the OpenBot MCP endpoint",
  },
  "GET /v1/integrations/openbot/mcp": {
    access: "tenant",
    tag: "openbot",
    summary: "Open the OpenBot MCP event stream or read its discovery hint",
  },
  "POST /v1/integrations/openbot/oauth/authorize": {
    access: "public",
    tag: "openbot",
    summary: "Start an OpenBot OAuth authorization (not configured)",
  },
  "POST /v1/integrations/openbot/oauth/token": {
    access: "public",
    tag: "openbot",
    summary: "Exchange an OpenBot OAuth code (not configured)",
  },
  "POST /v1/integrations/openbot/oauth/register": {
    access: "public",
    tag: "openbot",
    summary: "Register an OpenBot OAuth client (not configured)",
  },
  "POST /v1/integrations/openbot/tool/:toolId": {
    access: "tenant",
    tag: "openbot",
    summary: "Invoke an OpenBot tool",
  },
};
