type Descriptions = Readonly<Record<string, string | { [key: string]: string } | undefined>>;

export const TAG_DESCRIPTIONS: Descriptions = {
  access: "Door access commands.",
  convivencia: "Coexistence cases: opening, notification, descargos, committee, decision, appeal and its resolution, fine proposal, events, and closure.",
  fiscal: "Electronic invoicing emission queue: pre-invoices, portal checklists, and fiscal events.",
  signature: "Electronic signature envelopes: signers, OTP, sending, and the evidence package.",
  agents: "Agent discovery metadata, MCP transport, and tool invocation.",
  attendance: "Recording and reviewing the caller's own time entries.",
  auth: "Authentication endpoints delegated to Better Auth.",
  calls: "LiveKit room access, assembly recording consent, and walkie-talkie channels.",
  communications: "Listing and publishing coproperty announcements.",
  council: "Council dashboard summary.",
  directorio: "Coproperty directory: people, units, spatial structure, and ownership coefficients.",
  docs: "API and database readiness information.",
  documents: "Document assets, versioning, review, publication, and downloads.",
  finance: "Coproperty month-close information.",
  fraud: "Pre-execution risk assessment and review of actions placed on hold.",
  governance: "Governance approval votes and accountability reporting status.",
  intranet: "Coproperty posts, agenda events, and attendance replies.",
  obligations: "Coproperty legal and regulatory obligations.",
  oncall: "Coproperty on-call contacts.",
  openbot: "OpenBot integration endpoints for MCP and tool invocation.",
  parcels: "Parcels pending at the coproperty.",
  payments: "Wompi checkout signing, merchant configuration, and payment webhooks.",
  "platform-clients": "Platform client accounts and their lifecycle status.",
  "platform-compliance": "Support session records for platform compliance review.",
  "platform-coproperties": "Platform-wide coproperty directory.",
  "platform-finance": "Platform billing, invoices, credit notes, and monthly recurring revenue.",
  "platform-onboarding": "Platform onboarding runs, checklist items, and step retries.",
  "platform-ops": "Platform health, feature flags, incidents, and background job retries.",
  "platform-sales": "Platform sales pipeline, leads, proposals, and pilot requests.",
  "platform-support": "Starting support sessions on a coproperty.",
  polls: "Coproperty polls, unit voting, and aggregated results.",
  porteria: "Gatehouse visitor list.",
  pqrs: "Coproperty petitions, complaints, claims, and suggestions (PQRS).",
  procurement: "Vendor invitations, sealed bids, and approval of bid openings.",
  push: "Web Push subscriptions and the VAPID public key.",
  reservations: "Common areas and their reservations.",
  sac: "Customer service (SAC) tickets.",
  security: "Security alerts and incidents, and edge appliance pairing.",
  tenant: "Caller identity, coproperty memberships, invitations, and tenant context.",
  wifi: "Wi-Fi credentials, captive portal content, and RADIUS network access servers.",
  workforce: "Staff, assignments, teams, and work tasks.",
  ai: "Inteligência artificial e provedores de LLM",
  insurance: "Apólices e sinistros de seguros",
  moves: "Solicitações de mudança de unidade",
  patrimonio: "Bemessação e gestão de patrimônio",
  proveedores: "Fornecedores e convênios",
  "/v1/coproperties/{coproperty_id}/vendors.get": {
    coproperty_id: "Identificador da copropriedade responsável",
    category: "Categoria do fornecedor",
    limit: "Limite de resultados",
    status: "Status do fornecedor",
  },
  "/v1/coproperties/{coproperty_id}/vendors.post": {
    coproperty_id: "Identificador da copropriedade responsável",
  },
  "/v1/coproperties/{coproperty_id}/vendors/{vendor_id}.get": {
    coproperty_id: "Identificador da copropriedade responsável",
    vendor_id: "Identificador do fornecedor",
  },
  "/v1/coproperties/{coproperty_id}/vendors/{vendor_id}.patch": {
    coproperty_id: "Identificador da copropriedade responsável",
    vendor_id: "Identificador do fornecedor",
  },
  "/v1/coproperties/{coproperty_id}/vendors/{vendor_id}/contracts.get": {
    coproperty_id: "Identificador da copropriedade responsável",
    vendor_id: "Identificador do fornecedor",
  },
  "/v1/coproperties/{coproperty_id}/vendors/{vendor_id}/contracts.post": {
    coproperty_id: "Identificador da copropriedade responsável",
    vendor_id: "Identificador do fornecedor",
  },
  "/v1/coproperties/{coproperty_id}/vendors/{vendor_id}/unblock.post": {
    coproperty_id: "Identificador da copropriedade responsável",
    vendor_id: "Identificador do fornecedor",
  },
  "/v1/insurance/claims.get": {
    id: "Identificador único do sinistro",
    category: "Categoria do sinistro",
    limit: "Limite de resultados",
  },
  "/v1/insurance/claims/{id}.get": {
    id: "Identificador único do sinistro",
  },
  "/v1/insurance/claims/{id}/documents.post": {
    id: "Identificador único do sinistro",
  },
  "/v1/insurance/claims/{id}/payee.patch": {
    id: "Identificador único do sinistro",
  },
  "/v1/insurance/claims/{id}/payments.post": {
    id: "Identificador único do sinistro",
  },
  "/v1/insurance/claims/{id}/status.patch": {
    id: "Identificador único do sinistro",
  },
  "/v1/insurance/policies.get": {
    id: "Identificação única da apólice",
    limit: "Limite de resultados",
  },
  "/v1/insurance/policies/{id}.get": {
    id: "Identificação única da apólice",
  },
  "/v1/insurance/policies/{id}/assets.post": {
    id: "Identificação única da apólice",
  },
  "/v1/insurance/policies/{id}/cancel.post": {
    id: "Identificação única da apólice",
  },
  "/v1/insurance/policies/{id}/commissions.post": {
    id: "Identificação única da apólice",
  },
  "/v1/insurance/policies/{id}/renewals.post": {
    id: "Identificação única da apólice",
  },
  "/v1/insurance/risk-matrix-items.get": {
    id: "Identificador único do risco",
  },
  "/v1/insurance/risk-matrix-items/{id}.put": {
    id: "Identificador único do risco",
  },
  "/v1/move-requests/{id}/approve.post": {
    id: "Identificador único da solicitação de movimento",
  },
  "/v1/move-requests/{id}/cancel.post": {
    id: "Identificador único da solicitação de movimento",
  },
  "/v1/move-requests/{id}/reject.post": {
    id: "Identificador único da solicitação de movimento",
  },
  "/v1/patrimonio/assets.get": {
    coproperty_id: "Identificador da copropriedade responsável",
    id: "Identificador único do bem",
    limit: "Limite de resultados",
  },
  "/v1/patrimonio/assets/{id}.get": {
    id: "Identificador único do bem",
  },
  "/v1/patrimonio/assets/{id}.patch": {
    id: "Identificador único do bem",
  },
  "/v1/patrimonio/assets/{id}/activity.get": {
    id: "Identificador único do bem",
  },
  "/v1/patrimonio/assets/{id}/documents.get": {
    id: "Identificador único do bem",
  },
  "/v1/patrimonio/assets/{id}/documents.post": {
    id: "Identificador único do bem",
  },
  "/v1/patrimonio/assets/{id}/documents/{link_id}.delete": {
    link_id: "Identificador do link do documento",
  },
  "/v1/patrimonio/assets/{id}/work-orders.get": {
    id: "Identificador único do bem",
  },
  "/v1/patrimonio/assets/{id}/work-orders/{link_id}/unlink.post": {
    link_id: "Identificador do link da ordem de trabalho",
  },
  "/v1/platform/support-sessions/active.get": {
    id: "Identificador único da sessão de suporte",
  },
};
// Keys end at the parameter being described so subroutes reuse the same resource description.
export const PATH_PARAMETER_DESCRIPTIONS: Descriptions = {
  "/v1/access/doors/:id": "Identifier of the door to unlock.",
  "/v1/agents/tool/:toolId": "Identifier of the agent tool to invoke.",
  "/v1/calls/walkie/channels/:id": "Identifier of the walkie-talkie channel.",
  "/v1/calls/walkie/channels/:id/members/:userId": "Identifier of the user to remove from the channel.",
  "/v1/coefficients/versions/:id": "Identifier of the coefficient version.",
  "/v1/documents/assets/:id": "Identifier of the document asset.",
  "/v1/documents/files/:coproperty_id": "Identifier of the coproperty in the signed download URL.",
  "/v1/documents/files/:coproperty_id/:grant_id": "Identifier of the single-use document download grant.",
  "/v1/fraud/holds/:id": "Identifier of the risk hold.",
  "/v1/governance/approvals/:id": "Identifier of the approval to vote on.",
  "/v1/integrations/openbot/tool/:toolId": "Identifier of the OpenBot tool to invoke.",
  "/v1/internal/radius/:coproperty_id": "Identifier of the coproperty for the Wi-Fi login.",
  "/v1/internal/wifi/portal/:coproperty_id": "Identifier of the coproperty whose captive portal banner is requested.",
  "/v1/intranet/events/:id": "Identifier of the agenda event.",
  "/v1/intranet/posts/:id": "Identifier of the intranet post.",
  "/v1/oncall-contacts/:id": "Identifier of the on-call contact.",
  "/v1/platform/clients/:id": "Identifier of the platform client account.",
  "/v1/platform/onboarding/runs/:id": "Identifier of the onboarding run.",
  "/v1/platform/onboarding/runs/:id/checklist/:item": "Key of the onboarding checklist item.",
  "/v1/platform/onboarding/runs/:id/steps/:code": "Code of the onboarding step to retry.",
  "/v1/platform/ops/flags/:key": "Key of the feature flag to set.",
  "/v1/platform/ops/incidents/:id": "Identifier of the platform incident.",
  "/v1/platform/ops/jobs/:code": "Code of the background job to retry.",
  "/v1/platform/sales/leads/:id": "Identifier of the sales lead.",
  "/v1/platform/sales/proposals/:id": "Identifier of the sales proposal.",
  "/v1/persons/:id": "Identifier of the person.",
  "/v1/polls/:id": "Identifier of the poll.",
  "/v1/pqrs/:id": "Identifier of the PQRS request.",
  "/v1/common-areas/:id": "Identifier of the common area.",
  "/v1/common-areas/:id/blackouts/:blackoutId": "Identifier of the blackout window.",
  "/v1/reservations/:id": "Identifier of the common-area reservation.",
  "/v1/units/:id": "Identifier of the unit.",
  "/v1/vendor-bids/:id": "Identifier of the sealed vendor bid.",
  "/v1/wifi/credentials/:id": "Identifier of the Wi-Fi credential.",
  "/v1/wifi/event-credentials/:id": "Identifier of the event Wi-Fi credential.",
  "/v1/wifi/nas-devices/:id": "Identifier of the network access server (NAS).",
  "/v1/workforce/staff/:id": "Identifier of the staff member.",
  "/v1/workforce/staff/:id/assignments/:aid": "Identifier of the staff assignment.",
  "/v1/workforce/tasks/:id": "Identifier of the work task.",
  "/v1/attendance/exceptions/:id": "Identifier of the attendance exception.",
  "/v1/attendance/overtime-pre-approvals/:id": "Identifier of the overtime pre-approval request.",
  "/v1/attendance/shifts/:id": "Identifier of the work shift.",
  "/v1/billing/units/:unitId": "Identifier of the unit whose statement is requested.",
  "/v1/communications/announcements/:id": "Identifier of the announcement.",
  "/v1/communications/preferences/:channel": "Notification channel whose preference is updated.",
  "/v1/convivencia/cases/:id": "Identifier of the convivencia case.",
  "/v1/coproperties/:coproperty_id": "Identifier of the coproperty.",
  "/v1/coproperties/:coproperty_id/vendors/:vendor_id": "Identifier of the vendor within the coproperty.",
  "/v1/fiscal/emisores/:emisorId": "Issuer id in the form NIT-prefix: the tax id with its check digit, a dash, then the invoice prefix.",
  "/v1/fiscal/emisores/:emisorId/fila/:itemId": "Identifier of the emission queue item.",
  "/v1/gaos/agents/:id": "Identifier of the agent.",
  "/v1/gaos/approval-requests/:id": "Identifier of the agent approval request.",
  "/v1/gaos/drafts/:id": "Tool call identifier of the agent draft to confirm.",
  "/v1/gaos/kill-switch/:id": "Identifier of the kill switch.",
  "/v1/gaos/mandates/:id": "Identifier of the agent mandate.",
  "/v1/gaos/runs/:id": "Identifier of the agent run.",
  "/v1/insurance/claims/:id": "Identifier of the insurance claim.",
  "/v1/insurance/policies/:id": "Identifier of the insurance policy.",
  "/v1/insurance/risk-matrix-items/:id": "Identifier of the risk-matrix item.",
  "/v1/move-requests/:id": "Identifier of the move request.",
  "/v1/parcels/:id": "Identifier of the parcel.",
  "/v1/patrimonio/assets/:id": "Identifier of the asset.",
  "/v1/patrimonio/assets/:id/documents/:link_id": "Identifier of the asset document link.",
  "/v1/patrimonio/assets/:id/work-orders/:link_id": "Identifier of the asset work-order link.",
  "/v1/platform/finance/fe-documents/:id": "Identifier of the electronic invoice document.",
  "/v1/platform/sac/tickets/:id": "Identifier of the platform support ticket.",
  "/v1/porteria/visits/:id": "Identifier of the visit.",
  "/v1/sac/tickets/:id": "Identifier of the support ticket.",
  "/v1/sign/envelopes/:id": "Identifier of the signature envelope.",
};

// Descriptions for shared query schemas that do not already carry their own metadata.
export const QUERY_PARAMETER_DESCRIPTIONS: Readonly<Record<string, Descriptions | undefined>> = {
  "GET /v1/coproperties/:coproperty_id/vendors": {
    category: "Only return vendors in this category.",
    limit: "Maximum number of vendors to return.",
    status: "Only return vendors with this status.",
  },
  "GET /v1/finance/month-close": {
    period: "Accounting period to close, in YYYY-MM format.",
  },
  "GET /v1/fiscal/emisores/:emisorId/fila": {
    state: "Only return emission queue items in this state.",
  },
  "GET /v1/gaos/admin/usage": {
    period: "Usage period to report, in YYYY-MM format.",
  },
  "GET /v1/gaos/approvals": {
    status: "Only return approval requests with this status. Defaults to pending.",
  },
  "GET /v1/gaos/tasks": {
    status: "Only return tasks with this status.",
  },
  "GET /v1/governance/approvals": {
    cursor: "Opaque cursor from the previous page.",
    limit: "Maximum number of approvals to return.",
    subject_id: "Only return approvals for this subject identifier.",
    subject_type: "Only return approvals for this subject type.",
  },
  "GET /v1/insurance/claims": {
    cursor: "Opaque cursor from the previous page.",
    limit: "Maximum number of claims to return.",
    policy_id: "Only return claims for this insurance policy.",
  },
  "GET /v1/insurance/policies": {
    cursor: "Opaque cursor from the previous page.",
    limit: "Maximum number of policies to return.",
  },
  "GET /v1/insurance/risk-matrix-items": {
    cursor: "Opaque cursor from the previous page.",
    limit: "Maximum number of risk-matrix items to return.",
  },
  "GET /v1/patrimonio/assets": {
    category: "Only return assets in this category.",
    limit: "Maximum number of assets to return.",
    offset: "Number of matching assets to skip.",
    status: "Only return assets with this status.",
  },
  "GET /v1/patrimonio/assets/:id/activity": {
    limit: "Maximum number of activity entries to return.",
    offset: "Number of activity entries to skip.",
  },
  "GET /v1/patrimonio/assets/:id/work-orders": {
    limit: "Maximum number of work-order links to return.",
    offset: "Number of work-order links to skip.",
  },
  "GET /v1/platform/finance/fe-documents": {
    invoice_id: "Required. Identifier (UUID) of the invoice whose electronic invoice documents are listed.",
  },
  "GET /v1/platform/support-sessions/active": {
    limit: "Maximum number of active support sessions to return.",
  },
  "GET /v1/reservations": {
    cursor: "Opaque cursor from the previous page.",
    limit: "Maximum number of reservations to return.",
  },
  "GET /v1/reservations/mine": {
    cursor: "Opaque cursor from the previous page.",
    limit: "Maximum number of reservations to return.",
  },
  "GET /v1/documents/assets": {
    category: "Only return document assets in this category.",
    limit: "Maximum number of document assets to return.",
    offset: "Number of matching document assets to skip.",
  },
  "GET /v1/documents/assets/:id/access-log": {
    limit: "Maximum number of access log entries to return.",
    offset: "Number of access log entries to skip.",
  },
  "GET /v1/fraud/holds": { status: "Only return risk holds with this status." },
  "GET /v1/platform/clients": {
    kind: "Only return client accounts of this kind.",
    limit: "Maximum number of client accounts to return.",
    status: "Only return client accounts with this lifecycle status.",
  },
  "GET /v1/platform/compliance/support-sessions": { limit: "Maximum number of support sessions to return." },
  "GET /v1/platform/coproperties": {
    country_code: "Country of the coproperties to list, as a two-letter uppercase ISO country code.",
    limit: "Maximum number of coproperties to return.",
  },
  "GET /v1/platform/finance/coproperties": {
    country_code: "Country of the coproperties to count, as a two-letter uppercase ISO country code.",
  },
  "GET /v1/platform/finance/invoices": {
    account_id: "Only return invoices for this platform account.",
    limit: "Maximum number of invoices to return.",
    period: "Only return invoices for this billing month (YYYY-MM).",
  },
  "GET /v1/platform/finance/mrr": { period: "Billing month for the revenue calculation (YYYY-MM)." },
  "GET /v1/platform/sales/pipeline": { stage: "Only return leads at this sales pipeline stage." },
  "GET /v1/vendor-bids": {
    status: "`opened` (default) returns opened bids. `pending_opening` returns pending opening approval records for eligible council roles.",
  },
};
