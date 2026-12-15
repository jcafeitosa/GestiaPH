import { listUnitKinds } from "./modules/catalog/unit-kinds.ts";
import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { authMacro } from "./auth/session.ts";
import { DEV_NODE_ENVS, env } from "./env.ts";
import { openapi } from "@elysiajs/openapi";
import { createReadinessBody } from "./health.ts";
import { logError } from "./observability/logger.ts";
import {
  httpRed,
  markRequestStart,
  metricsAuthorized,
  recordRequest,
  assignRequestId,
  requestIdOf,
  routeLabel,
  toPrometheusText,
} from "./observability/http.ts";
import { db } from "./db/client.ts";
import { sql } from "drizzle-orm";
import {
  getWompiConfig,
  handleWompiCheckoutSignature,
  handleWompiMerchantConfig,
  handleWompiWebhook,
} from "./payments/wompi-routes.ts";
import { settleWompiTransaction } from "./payments/settlement.ts";
import {
  handleDevAuthStatus,
  handleListMemberships,
  handleSetActiveCoproperty,
  handleTenantPing,
  authHandler,
} from "./tenant/routes.ts";
import { runInRequestTx } from "./tenant/rls.ts";
import { handleMintCallToken } from "./livekit/handlers.ts";
import { handleRecordingConsent, handleRecordingStart } from "./livekit/recording-handlers.ts";
import { handleSubscribePush, handleUnsubscribePush, handleVapidPublicKey } from "./push/handlers.ts";
import { handleCreateWalkieChannel, handleListWalkieChannels } from "./livekit/walkie-channels.ts";
import { handleAddWalkieMember, handleRemoveWalkieMember } from "./livekit/walkie-members.ts";
import { handleLiveKitWebhook } from "./livekit/webhooks.ts";
import { loadLiveKitConfig } from "./livekit/config.ts";
import { handleRaiseSecurityAlert } from "./security/alert-handlers.ts";
import { handleUnlockDoor } from "./access/door-unlock-handlers.ts";
import { handleAcceptInvitation, handleCreateInvitation } from "./tenant/invitations.ts";
import { handleCouncilDashboardSummary } from "./modules/council/handlers.ts";
import {
  handleCreateApproval,
  handleCreateApprovalRequest,
  handleListApprovals,
  handleRendicionStatus,
  handleVoteApproval,
} from "./modules/governance/handlers.ts";
import {
  handleCreateSignEnvelope,
  handleDeclineSignEnvelope,
  handleGetSignEvidencePackage,
  handleIssueSignerOtp,
  handleSendSignEnvelope,
  handleSignEnvelope,
} from "./modules/signatures/handlers.ts";
import { handleMonthClose } from "./modules/finance/handlers.ts";
import { handleMyAccount, handleUnitStatement } from "./modules/cartera/handlers.ts";
import {
  handleDeliverParcel,
  handleListParcelsByUnit,
  handleNotifyParcel,
  handleRegisterParcel,
  handleReturnParcel,
} from "./modules/operations/parcel-handlers.ts";
import {
  handleAnswerPqrs,
  handleAssignPqrs,
  handleChangePqrsStatus,
  handleCreateWorkTaskFromPqrs,
  handleCreatePqrs,
  handleEscalatePqrs,
  handleGetPqrs,
  handleApproveReservation,
  handleCancelReservation,
  handleCreateReservation,
  handleCreateReservationBlackout,
  handleEmitReservationReminders,
  handleListReservationBlackouts,
  handleRemoveReservationBlackout,
  handleRejectReservation,
  handleCreateSecurityIncident,
  handleListCommonAreas,
  handleListObligations,
  handleListParcels,
  handleListPqrs,
  handleListMyReservations,
  handleListReservations,
  handleAssignSacTicket,
  handleChangeSacPriority,
  handleChangeSacStatus,
  handleCommentSacTicket,
  handleCreateSacTicket,
  handleEscalateSacTicket,
  handleGetSacTicket,
  handleListSacTickets,
  handleListSecurityIncidents,
  handleListVisitors,
  handleListWorkTasks,
  handleCheckOutVisit,
  handleListOpenVisits,
  handleRegisterVisit,
  handlePatchWorkTask,
} from "./modules/operations/handlers.ts";
import {
  handleAppealConvivenciaCase,
  handleCloseConvivenciaCase,
  handleConvivenciaFineProposal,
  handleDecideConvivenciaCase,
  handleGetConvivenciaCase,
  handleListConvivenciaEvents,
  handleNotifyConvivenciaCase,
  handleOpenConvivenciaCase,
  handleRecordConvivenciaCommittee,
  handleResolveConvivenciaAppeal,
  handleSubmitDescargos,
} from "./modules/operations/convivencia-handlers.ts";
import { handleAiAsk, handleAiUsage } from "./modules/ai/handlers.ts";
import {
  handleCreateAnnouncement,
  handleListAnnouncementDeliveries,
  handleListAnnouncements,
  handleMarkAnnouncementRead,
  handleUpdateContactPreference,
} from "./modules/communications/handlers.ts";
import {
  handleCountersignVendorBidOpening,
  handleCreateVendorInvitation,
  handleListVendorBids,
  handlePublicVendorBidLookup,
  handleRequestVendorBidOpening,
  handleSubmitVendorBid,
} from "./modules/procurement/handlers.ts";
import { openingDisabledResponse, vendorBidOpeningEnabled } from "./modules/procurement/opening-gate.ts";
import {
  handleUnblockVendor,
  handleCreateContract,
  handleCreateVendor,
  handleGetVendor,
  handleListContracts,
  handleListVendors,
  handlePatchVendor,
} from "./modules/proveedores/handlers.ts";
import {
  handleClosePoll,
  handleCreatePoll,
  handleGetPoll,
  handleListPolls,
  handlePollExport,
  handlePollResults,
  handlePublishPoll,
  handleVote,
} from "./modules/polls/handlers.ts";
import {
  handleApproveMoveRequest,
  handleCancelMoveRequest,
  handleCreateMoveRequest,
  handleGetMovePolicy,
  handleListHeldMoveUnits,
  handleListMoveRequests,
  handlePutMovePolicy,
  handleRejectMoveRequest,
} from "./modules/moves/handlers.ts";
import {
  handleAgentCard,
  handleAuthorizationServerMetadata,
  handleMcpClientMetadata,
  handleMcpGet,
  handleMcpPost,
  handleOAuthNotReady,
  handleProtectedResourceMetadata,
  handleToolInvoke,
} from "./integrations/agents/handlers.ts";
import {
  handleFinanceCoproperties,
  handleListActiveSupportSessions,
  handleListPlatformCoproperties,
  handleStartSupportSession,
} from "./modules/platform/handlers.ts";
import { PILOT_LEAD_PATH, handlePilotLead, pilotLeadPreflight, withPilotLeadCors } from "./modules/platform/pilot-lead.ts";
import { handleComplianceSupportSessions } from "./modules/platform/compliance.ts";
import {
  handleGetClient,
  handleListClients,
  handleReactivateClient,
  handleSuspendClient,
} from "./modules/platform/clients.ts";
import {
  handleContactReveal,
  handleCreateProposal,
  handleListProposals,
  handleSetProposalStatus,
} from "./modules/platform/sales-proposals.ts";
import {
  handleCreateLead,
  handlePipeline,
  handleSetLeadStage,
  handleWinLead,
} from "./modules/platform/sales.ts";
import {
  handleChecklistItem,
  handleGetRun,
  handleReady,
  handleRetryStep,
  handleStartRun,
} from "./modules/platform/onboarding.ts";
import { handleAcceptAdminInvitation } from "./modules/platform/admin-acceptance.ts";
import { handleGetPlatformSacTicket, handleListPlatformSacTickets } from "./modules/platform/sac-l0.ts";
import {
  handleHealth,
  handleMoveIncident,
  handleOpenIncident,
  handleRetryJob,
  handleSetFlag,
} from "./modules/platform/ops.ts";
import {
  handleCreditNote,
  handleIssueInvoice,
  handleListFiscalDocuments,
  handleListInvoices,
  handleMrr,
  handleRegisterFiscalDocument,
} from "./modules/platform/billing.ts";
import {
  handleCreatePerson,
  handleCreateUnit,
  handleListPersons,
  handleListMyUnits,
  handleListUnits,
  handleImportUnits,
  handleUpdateUnit,
  handleGetCurrentCoefficients,
  handleCreateCoefficientVersion,
  handlePublishCoefficientVersion,
} from "./modules/directorio/handlers.ts";
import { handleListEventCredentials, handleRegenerateEventPassword } from "./modules/wifi/event-routes.ts";
import {
  handleApplySpaceTemplate,
  handleCreateSpaceNode,
  handleGetConfigurationValidation,
  handleListSpaceNodes,
} from "./modules/spatial/handlers.ts";
import {
  handleCreatePost,
  handleListPosts,
  handleManagePosts,
  handleUpdatePost,
} from "./modules/intranet/posts-handlers.ts";
import {
  handleCreateEvent,
  handleEventIcs,
  handleListEvents,
  handleRsvp,
  handleUpdateEvent,
} from "./modules/intranet/events-handlers.ts";
import {
  handleCreateOncallContact,
  handleDeleteOncallContact,
  handleListOncallContacts,
  handleUpdateOncallContact,
} from "./modules/oncall/handlers.ts";
import {
  handleCreateStaffAssignment,
  handleCreateStaffMember,
  handleGetOwnStaff,
  handleListStaffMembers,
  handleListStaffTeams,
  handleUpdateStaffAssignment,
} from "./modules/workforce/handlers.ts";
import {
  handleCreateAttendanceException,
  handleCreateAttendancePost,
  handleCreateAttendanceShift,
  handleCreateOvertimePreApproval,
  handleCreateTimeEntry,
  handleDecideAttendanceException,
  handleDecideOvertimePreApproval,
  handleGetAttendancePolicy,
  handleListAttendanceExceptions,
  handleListAttendancePosts,
  handleListAttendanceShifts,
  handleListOvertimePreApprovals,
  handleListOwnTimeEntries,
  handleUpdateAttendanceShift,
  handleUpsertAttendancePolicy,
} from "./modules/attendance/handlers.ts";
import {
  handleListFiscalQueue,
  handleCreateFiscalQueueItem,
  handleRegisterFiscalQueueItem,
  handleBillFiscalQueueItem,
  handleFiscalQueueEvent,
} from "./modules/fiscal/handlers.ts";
import {
  handleCancelAiRun,
  handleCompleteRun,
  handleDecideApproval,
  handleEngageGlobalKillSwitch,
  handleEngageKillSwitch,
  handleGetAiRun,
  handleListKillSwitches,
  handleOpenAiRun,
  handleRecordToolCall,
  handleReleaseKillSwitch,
  handlePauseAiRun,
  handleResumeAiRun,
  handleConfirmDraft,
  handleGaosAdminUsage,
  handleListAiApprovals,
  handleListAiTasks,
  handleListAgents,
  handleGetAgent,
  handleCreateMandate,
  handleChangeMandateStatus,
  handleIssueAgentToken,
  handleRequestKillSwitchRelease,
  handleRequestApproval,
} from "./modules/agent-os/handlers.ts";
import {
  handleChangeWifiPassword,
  handleCreateWifiCredential,
  handleGuestPasswordWidget,
  handleListWifiCredentials,
  handleRevokeWifiCredential,
} from "./modules/wifi/handlers.ts";
import { handlePortalBanner } from "./modules/wifi/portal-handlers.ts";
import { handleRadiusAuthorize } from "./modules/wifi/radius-handlers.ts";
import {
  handleAccessLog,
  handleAddVersion,
  handleApprove,
  handleArchive,
  handleCreateAsset,
  handleDeleteAsset,
  handleDownload,
  handleDriveLink,
  handleFile,
  handleGetAsset,
  handleListAssets,
  handleListFolders,
  handlePublish,
  handleReturnToDraft,
  handleSignatureRequest,
  handleSubmitReview,
} from "./modules/documents/handlers.ts";
import { handleClaimEdgePairing, handleEdgeAnnounce, handleEdgeAnnounceStatus } from "./edge/pairing-handlers.ts";
import { handleCreateNasDevice, handleRotateNasApiKey, handleRotateRadiusSecret } from "./modules/wifi/nas-handlers.ts";
import {
  handleAlerts as handlePatrimonioAlerts,
  handleCreateAsset as handleCreatePatrimonioAsset,
  handleDecommissionAsset,
  handleExportInventory,
  handleGetAsset as handleGetPatrimonioAsset,
  handleLinkDocument,
  handleLinkWorkTask,
  handleListActivity,
  handleListAssets as handleListPatrimonioAssets,
  handleListDocumentLinks,
  handleListWorkLinks,
  handlePatchAsset,
  handleSummaryReport,
  handleUnlinkDocument,
  handleUnlinkWorkTask,
} from "./modules/patrimonio/handlers.ts";
import {
  handleAttachClaimDocument,
  handleCancelPolicy,
  handleChangeClaimPayee,
  handleChangeClaimStatus,
  handleCommission,
  handleCreatePolicy,
  handleCreateRiskItem,
  handleGetClaim,
  handleGetPolicy,
  handleLinkPolicyAsset,
  handleListClaims,
  handleListPolicies,
  handleListRiskItems,
  handleOpenClaim,
  handleRecordClaimPayment,
  handleRenewPolicy,
  handleUpdateRiskItem,
} from "./modules/insurance/handlers.ts";
import {
  handleEvaluateAct,
  handleGetHold,
  handleListHolds,
  handleRejectHold,
  handleReleaseHold,
} from "./modules/fraud/handlers.ts";

const wompiConfig = getWompiConfig();

// Client-side Elysia errors keep their default responses; every other error becomes a generic 500.
const CLIENT_ERROR_CODES: Record<string, true> = {
  INVALID_COOKIE_SIGNATURE: true,
  INVALID_FILE_TYPE: true,
  NOT_FOUND: true,
  PARSE: true,
  VALIDATION: true,
};

// Route map served by GET /v1. Outside development/test it is omitted: that endpoint is unauthenticated.
const ROUTE_LIST_VISIBLE = DEV_NODE_ENVS[env.NODE_ENV] === true;
const ROUTE_LIST = {
  tenant: {
    memberships: "GET /v1/session/memberships",
    activeCoproperty: "POST /v1/session/active-coproperty",
    ping: "GET /v1/tenant/ping (requires X-Coproperty-Id + dev auth)",
  },
  council: {
    dashboardSummary: "GET /v1/council/dashboard-summary (DB-D; council, fiscal, admin_ph)",
  },
  governance: {
    approvals: "GET /v1/governance/approvals",
    createApproval: "POST /v1/governance/approvals",
    approvalRequests: "POST /v1/governance/approval-requests",
    vote: "POST /v1/governance/approvals/:id/vote",
    rendicion: "GET /v1/governance/rendicion-status",
  },
  sign: {
    createEnvelope: "POST /v1/sign/envelopes",
    sendEnvelope: "POST /v1/sign/envelopes/:id/send",
    issueOtp: "POST /v1/sign/envelopes/:id/otp",
    sign: "POST /v1/sign/envelopes/:id/sign",
    decline: "POST /v1/sign/envelopes/:id/decline",
    evidencePackage: "GET /v1/sign/envelopes/:id/evidence-package",
  },
  finance: {
    monthClose: "GET /v1/finance/month-close?period=YYYY-MM",
  },
  operations: {
    obligations: "GET /v1/obligations",
    pqrs: "GET|POST /v1/pqrs, GET /v1/pqrs/:id, PATCH /v1/pqrs/:id/status, POST /v1/pqrs/:id/work-task, POST /v1/pqrs/:id/assign, POST /v1/pqrs/:id/answer, POST /v1/pqrs/:id/escalate",
    sac: "GET|POST /v1/sac/tickets, GET /v1/sac/tickets/:id, PATCH /v1/sac/tickets/:id/status, POST /v1/sac/tickets/:id/assign, POST /v1/sac/tickets/:id/comments, PATCH /v1/sac/tickets/:id/priority, POST /v1/sac/tickets/:id/escalate",
    porteria: "GET /v1/porteria/visitors, GET /v1/porteria/visits/open, POST /v1/porteria/visits, POST /v1/porteria/visits/:id/check-out",
    parcels: "GET /v1/parcels/pending, GET /v1/parcels/by-unit, POST /v1/parcels, POST /v1/parcels/:id/notify, PATCH /v1/parcels/:id/deliver, PATCH /v1/parcels/:id/return",
    commonAreas: "GET /v1/common-areas, GET|POST /v1/common-areas/:id/blackouts, DELETE /v1/common-areas/:id/blackouts/:blackoutId",
    reservations: "GET|POST /v1/reservations, POST /v1/reservations/reminders",
    reservationsMine: "GET /v1/reservations/mine",
    workforceTasks: "GET /v1/workforce/tasks",
    workforceTaskPatch: "PATCH /v1/workforce/tasks/:id",
    securityIncidents: "GET|POST /v1/security/incidents",
  },
  access: {
    doorUnlock: "POST /v1/access/doors/:id/unlock (supervisor_seguridad; Idempotency-Key; no MQTT publish yet)",
  },
  insurance: {
    policies: "GET|POST /v1/insurance/policies, GET /v1/insurance/policies/:id (M26; council, admin_ph, director, accountant)",
    claims: "GET|POST /v1/insurance/claims, GET /v1/insurance/claims/:id (M26)",
    riskMatrix: "GET|POST /v1/insurance/risk-matrix-items, PUT /v1/insurance/risk-matrix-items/:id (M26)",
  },
  procurement: {
    vendorBidLookup: "GET /v1/public/vendor-bids/lookup (X-Vendor-Token)",
    vendorBidSubmit: "POST /v1/public/vendor-bids/submit (X-Vendor-Token, Idempotency-Key)",
    vendorInvitations: "POST /v1/vendor-invitations (admin_ph)",
    vendorBidOpeningRequest: "POST /v1/vendor-bids/:id/opening (opener A, Idempotency-Key)",
    vendorBidOpeningCountersign: "POST /v1/vendor-bids/:id/opening/countersign (opener B, own session)",
    vendorBidsPendingOpening: "GET /v1/vendor-bids?status=pending_opening (consejo)",
    vendorBidsOpened: "GET /v1/vendor-bids?status=opened",
  },
  payments: {
    wompiMerchant: "GET /v1/payments/wompi/merchant-config",
    wompiCheckoutSignature: "POST /v1/payments/wompi/checkout-signature",
    wompiWebhook: "POST /v1/webhooks/wompi",
  },
  auth: {
    betterAuth: "POST /api/auth/*",
  },
  agents: {
    mcp: "POST|GET /v1/agents/mcp",
    agentCard: "GET /.well-known/agent-card.json",
    tools: "POST /v1/agents/tool/:toolId",
    wellKnown: "/.well-known/oauth-protected-resource/mcp",
  },
  fraud: {
    assess: "POST /v1/fraud/assessments (act evaluated before effect; DB-backed)",
    holds: "GET /v1/fraud/holds, GET /v1/fraud/holds/:id",
    holdDecisions: "POST /v1/fraud/holds/:id/release, POST /v1/fraud/holds/:id/reject (human only)",
  },
  openbot: {
    mcp: "POST /v1/integrations/openbot/mcp (alias)",
    tools: "POST /v1/integrations/openbot/tool/:toolId (alias)",
  },
};

export function createApp(
  options: { isDraining?: () => boolean; isOpeningEnabled?: () => boolean } = {},
) {
  // M43 opening gate (spec §8/§9, condition B): off means the two opening routes answer 503 before auth or any DB
  // access. The default reads the flag per request; tests pass their own function.
  const isOpeningEnabled = options.isOpeningEnabled ?? (() => vendorBidOpeningEnabled());
  const openingDisabled = (): Response | null => openingDisabledResponse(isOpeningEnabled());

  const app = new Elysia({ name: "gestiaph-api" })
    // Public pilot-lead form: the marketing origin may preflight and POST this one route, without credentials.
    // Registered before the global CORS so its preflight is answered here.
    .onRequest(({ request, set }) => {
      if (request.method === "OPTIONS" && new URL(request.url).pathname === PILOT_LEAD_PATH) {
        // The global CORS may already have staged Allow-Credentials; this route never takes credentials.
        delete set.headers["access-control-allow-credentials"];
        return pilotLeadPreflight(request);
      }
    })
    .use(cors({ origin: env.WEB_ORIGIN, credentials: true, exposeHeaders: ["x-request-id"] }))
    // The global CORS adds Allow-Credentials to every response. The pilot-lead route never takes credentials.
    .mapResponse({ as: "global" }, ({ request, response, set }) => {
      if (new URL(request.url).pathname !== PILOT_LEAD_PATH) return;
      delete set.headers["access-control-allow-credentials"];
      if (response instanceof Response) {
        response.headers.delete("access-control-allow-credentials");
        return response;
      }
    })
    .use(openapi({ enabled: ROUTE_LIST_VISIBLE }))
    .use(authMacro)
    .onRequest(({ request, set }) => {
      markRequestStart(request);
      // One id per request: echoed to the client, written to the access log and to the error log.
      set.headers["x-request-id"] = assignRequestId(request);
    })
    .onAfterResponse({ as: "global" }, ({ request, route, response, set }) => {
      // Telemetry must never fail the request it describes.
      try {
        const raw = response instanceof Response ? response.status : Number(set.status ?? 200);
        const status = Number.isInteger(raw) && raw >= 100 && raw <= 599 ? raw : 500;
        const requestId = requestIdOf(request);
        const line = recordRequest(request, route, status, requestId);
        // Access lines go to stderr so stdout stays clean for callers that parse child-process output as JSON.
        // Silent under bun test. RED is still recorded.
        if (env.NODE_ENV !== "test") process.stderr.write(`${line}\n`);
      } catch (error) {
        logError("access_log_failed", {}, error);
      }
    })
    .onError({ as: "global" }, (ctx) => {
      const { code, error, request, set } = ctx;
      const requestId = requestIdOf(request);
      if (code === "NOT_FOUND") {
        // The access log and RED read the status from `set`, not from a Response returned here.
        set.status = 404;
        // Unknown route: same JSON contract as every other API error, not Elysia's bare text.
        return Response.json(
          { error: "not_found", message: "Recurso no encontrado." },
          { status: 404, headers: { "x-request-id": requestId } },
        );
      }
      if (CLIENT_ERROR_CODES[code] === true) return;
      // Route template only: the raw pathname can carry a public vendor-portal token.
      const route = (ctx as { route?: string }).route;
      logError(
        "unhandled_error",
        {
          request_id: requestId,
          method: request.method,
          route: routeLabel(route, 500),
          code: String(code),
        },
        error,
      );
      set.status = 500;
      return Response.json(
        {
          error: "internal",
          message: "Ocurrió un error interno. Intenta de nuevo más tarde.",
          request_id: requestId,
        },
        { status: 500, headers: { "x-request-id": requestId } },
      );
    })
    .get("/metrics", ({ request, set }) => {
      const token = env.METRICS_TOKEN;
      if (!token) {
        set.status = 404;
        return "not found";
      }
      if (!metricsAuthorized(request.headers.get("authorization"), token)) {
        set.status = 401;
        return "unauthorized";
      }
      set.headers["content-type"] = "text/plain; version=0.0.4; charset=utf-8";
      return toPrometheusText(httpRed.snapshot());
    }, { detail: { hide: true } })
    .get("/health", async ({ set }) => {
      const body = await createReadinessBody({
        database: async () => {
          // During shutdown the instance must report not-ready so load balancers stop routing to it
          // while in-flight requests drain (see shutdown.ts). Fails fast, before touching the pool.
          if (options.isDraining?.()) throw new Error("shutting down");
          // RF-173 P2-1: bound the probe statement server-side (1 s, below the pool's 30 s default) inside
          // its own transaction, so a slow database frees this connection at the deadline instead of holding
          // it while orchestrator probes pile up.
          await db.transaction(async (tx) => {
            await tx.execute(sql`set local statement_timeout = '1000'`);
            await tx.execute(sql`select 1`);
          });
        },
      });
      if (body.status !== "ok") set.status = 503;
      return body;
    });
  if (env.GESTIAPH_E0_DEV_AUTH) app.get("/v1/dev/auth-status", () => runInRequestTx(() => handleDevAuthStatus()));
  return app
    .get("/v1", () => ({
      name: "GestiaPH API",
      epic: "E0",
      docs: "/health",
      ...(ROUTE_LIST_VISIBLE ? ROUTE_LIST : {}),
    }))
    .get("/v1/session/memberships", ({ request }) =>
      handleListMemberships(request),
    )
    .post("/v1/session/active-coproperty", async ({ request }) =>
      handleSetActiveCoproperty(request),
    )
    .post("/v1/memberships/invitations", ({ request }) => runInRequestTx(() => handleCreateInvitation(request)))
    .post("/v1/memberships/invitations/accept", ({ request }) => runInRequestTx(() => handleAcceptInvitation(request)))
    .post("/v1/onboarding/admin-invitation/accept", ({ request }) => handleAcceptAdminInvitation(request))
    .get("/v1/tenant/ping", async ({ request }) => runInRequestTx(() => handleTenantPing(request)))
    .get("/v1/council/dashboard-summary", async ({ request }) =>
      handleCouncilDashboardSummary(request),
    )
    .get("/v1/governance/approvals", async ({ request }) =>
      handleListApprovals(request),
    )
    .post("/v1/governance/approvals", async ({ request }) =>
      runInRequestTx(() => handleCreateApproval(request)),
    )
    .post("/v1/governance/approval-requests", async ({ request }) =>
      runInRequestTx(() => handleCreateApprovalRequest(request)),
    )
    .post("/v1/governance/approvals/:id/vote", async ({ request, params }) =>
      handleVoteApproval(request, params.id),
    )
    .get("/v1/governance/rendicion-status", async ({ request }) =>
      handleRendicionStatus(request),
    )
    .post("/v1/sign/envelopes", async ({ request }) => handleCreateSignEnvelope(request))
    .post("/v1/sign/envelopes/:id/send", async ({ request, params }) =>
      handleSendSignEnvelope(request, params.id),
    )
    .post("/v1/sign/envelopes/:id/otp", async ({ request, params }) =>
      handleIssueSignerOtp(request, params.id),
    )
    .post("/v1/sign/envelopes/:id/sign", async ({ request, params }) =>
      handleSignEnvelope(request, params.id),
    )
    .post("/v1/sign/envelopes/:id/decline", async ({ request, params }) =>
      handleDeclineSignEnvelope(request, params.id),
    )
    .get("/v1/sign/envelopes/:id/evidence-package", async ({ request, params }) =>
      handleGetSignEvidencePackage(request, params.id),
    )
    .get("/v1/finance/month-close", async ({ request }) =>
      handleMonthClose(request),
    )
    .get("/v1/obligations", async ({ request }) =>
      handleListObligations(request),
    )
    .post("/v1/calls/token", async ({ request }) => runInRequestTx(() => handleMintCallToken(request)))
    .get("/v1/calls/walkie/channels", async ({ request }) => runInRequestTx(() => handleListWalkieChannels(request)))
    .post("/v1/calls/walkie/channels", async ({ request }) => runInRequestTx(() => handleCreateWalkieChannel(request)))
    .post("/v1/calls/walkie/channels/:id/members", async ({ request, params }) =>
      runInRequestTx(() => handleAddWalkieMember(request, params.id)),
    )
    .delete("/v1/calls/walkie/channels/:id/members/:userId", async ({ request, params }) =>
      runInRequestTx(() => handleRemoveWalkieMember(request, params.id, params.userId)),
    )
    .post("/v1/calls/recording/consent", async ({ request }) => runInRequestTx(() => handleRecordingConsent(request)))
    .post("/v1/calls/recording/start", async ({ request }) => runInRequestTx(() => handleRecordingStart(request)))
    .post("/v1/security/alerts", async ({ request }) => runInRequestTx(() => handleRaiseSecurityAlert(request)))
    .post("/v1/access/doors/:id/unlock", async ({ request, params }) =>
      runInRequestTx(() => handleUnlockDoor(request, params.id)),
    )
    .get("/v1/pqrs", async ({ request }) => runInRequestTx(() => handleListPqrs(request)))
    .post("/v1/pqrs", async ({ request }) => runInRequestTx(() => handleCreatePqrs(request)))
    .get("/v1/pqrs/:id", async ({ request, params }) => runInRequestTx(() => handleGetPqrs(request, params.id)))
    .patch("/v1/pqrs/:id/status", async ({ request, params }) =>
      handleChangePqrsStatus(request, params.id),
    )
    .post("/v1/pqrs/:id/work-task", async ({ request, params }) =>
      runInRequestTx(() => handleCreateWorkTaskFromPqrs(request, params.id)),
    )
    .post("/v1/pqrs/:id/assign", async ({ request, params }) => runInRequestTx(() => handleAssignPqrs(request, params.id)))
    .post("/v1/pqrs/:id/answer", async ({ request, params }) => runInRequestTx(() => handleAnswerPqrs(request, params.id)))
    .post("/v1/pqrs/:id/escalate", async ({ request, params }) => runInRequestTx(() => handleEscalatePqrs(request, params.id)))
    .get("/v1/communications/announcements", async ({ request }) => runInRequestTx(() => handleListAnnouncements(request)))
    .post("/v1/communications/announcements", async ({ request }) => runInRequestTx(() => handleCreateAnnouncement(request)))
    .post("/v1/communications/announcements/:id/read", async ({ request, params }) =>
      runInRequestTx(() => handleMarkAnnouncementRead(request, params.id)),
    )
    .get("/v1/communications/announcements/:id/deliveries", async ({ request, params }) =>
      runInRequestTx(() => handleListAnnouncementDeliveries(request, params.id)),
    )
    .put("/v1/communications/preferences/:channel", async ({ request, params }) =>
      runInRequestTx(() => handleUpdateContactPreference(request, params.channel)),
    )
    .get("/v1/space-nodes", async ({ request }) => runInRequestTx(() => handleListSpaceNodes(request)))
    .get("/v1/space-nodes/validation", async ({ request }) => runInRequestTx(() => handleGetConfigurationValidation(request)))
    .post("/v1/space-nodes", async ({ request }) => runInRequestTx(() => handleCreateSpaceNode(request)))
    .post("/v1/space-nodes/template", async ({ request }) => runInRequestTx(() => handleApplySpaceTemplate(request)))
    .get("/v1/polls", async ({ request }) => runInRequestTx(() => handleListPolls(request)))
    .post("/v1/polls", async ({ request }) => runInRequestTx(() => handleCreatePoll(request)))
    .get("/v1/polls/:id", async ({ request, params }) => runInRequestTx(() => handleGetPoll(request, params.id)))
    .post("/v1/polls/:id/publish", async ({ request, params }) => runInRequestTx(() => handlePublishPoll(request, params.id)))
    .post("/v1/polls/:id/close", async ({ request, params }) => runInRequestTx(() => handleClosePoll(request, params.id)))
    .post("/v1/polls/:id/votes", async ({ request, params }) => runInRequestTx(() => handleVote(request, params.id)))
    .get("/v1/polls/:id/results", async ({ request, params }) => runInRequestTx(() => handlePollResults(request, params.id)))
    .get("/v1/polls/:id/export", async ({ request, params }) => runInRequestTx(() => handlePollExport(request, params.id)))
    .get("/v1/move-policy", async ({ request }) => runInRequestTx(() => handleGetMovePolicy(request)))
    .put("/v1/move-policy", async ({ request }) => runInRequestTx(() => handlePutMovePolicy(request)))
    .get("/v1/move-requests", async ({ request }) => runInRequestTx(() => handleListMoveRequests(request)))
    .get("/v1/move-requests/units", async ({ request }) => runInRequestTx(() => handleListHeldMoveUnits(request)))
    .post("/v1/move-requests", async ({ request }) => runInRequestTx(() => handleCreateMoveRequest(request)))
    .post("/v1/move-requests/:id/approve", async ({ request, params }) =>
      runInRequestTx(() => handleApproveMoveRequest(request, params.id)),
    )
    .post("/v1/move-requests/:id/reject", async ({ request, params }) =>
      runInRequestTx(() => handleRejectMoveRequest(request, params.id)),
    )
    .post("/v1/move-requests/:id/cancel", async ({ request, params }) =>
      runInRequestTx(() => handleCancelMoveRequest(request, params.id)),
    )
    .post("/v1/ai/ask", async ({ request }) => runInRequestTx(() => handleAiAsk(request)))
    .get("/v1/ai/usage", async ({ request }) => runInRequestTx(() => handleAiUsage(request)))
    .get("/v1/units/mine", async ({ request }) => handleListMyUnits(request))
    .get("/v1/units", async ({ request }) => runInRequestTx(() => handleListUnits(request)))
    .post("/v1/units", async ({ request }) => runInRequestTx(() => handleCreateUnit(request)))
    .patch("/v1/units/:id", async ({ request, params }) => runInRequestTx(() => handleUpdateUnit(request, params.id)))
    .get("/v1/coefficients/current", async ({ request }) => runInRequestTx(() => handleGetCurrentCoefficients(request)))
    .post("/v1/coefficients/versions", async ({ request }) => runInRequestTx(() => handleCreateCoefficientVersion(request)))
    .post("/v1/coefficients/versions/:id/publish", async ({ request, params }) =>
      handlePublishCoefficientVersion(request, params.id),
    )
    .get("/v1/persons", async ({ request }) => runInRequestTx(() => handleListPersons(request)))
    .post("/v1/onboarding/imports", async ({ request }) => runInRequestTx(() => handleImportUnits(request)))
    .post("/v1/persons", async ({ request }) => runInRequestTx(() => handleCreatePerson(request)))
    .get("/v1/sac/tickets", async ({ request }) =>
      handleListSacTickets(request),
    )
    .post("/v1/sac/tickets", async ({ request }) => runInRequestTx(() => handleCreateSacTicket(request)))
    .get("/v1/sac/tickets/:id", async ({ request, params }) => runInRequestTx(() => handleGetSacTicket(request, params.id)))
    .patch("/v1/sac/tickets/:id/status", async ({ request, params }) => runInRequestTx(() => handleChangeSacStatus(request, params.id)))
    .post("/v1/sac/tickets/:id/assign", async ({ request, params }) => runInRequestTx(() => handleAssignSacTicket(request, params.id)))
    .post("/v1/sac/tickets/:id/comments", async ({ request, params }) => runInRequestTx(() => handleCommentSacTicket(request, params.id)))
    .patch("/v1/sac/tickets/:id/priority", async ({ request, params }) => runInRequestTx(() => handleChangeSacPriority(request, params.id)))
    .post("/v1/sac/tickets/:id/escalate", async ({ request, params }) => runInRequestTx(() => handleEscalateSacTicket(request, params.id)))
    .get("/v1/porteria/visitors", async ({ request }) =>
      handleListVisitors(request),
    )
    .post("/v1/porteria/visits", async ({ request }) =>
      handleRegisterVisit(request),
    )
    .get("/v1/porteria/visits/open", async ({ request }) =>
      handleListOpenVisits(request),
    )
    .post("/v1/porteria/visits/:id/check-out", async ({ request, params }) =>
      handleCheckOutVisit(request, params.id),
    )
    .get("/v1/parcels/pending", async ({ request }) =>
      handleListParcels(request),
    )
    .get("/v1/parcels/by-unit", async ({ request }) =>
      handleListParcelsByUnit(request),
    )
    .post("/v1/parcels", async ({ request }) =>
      handleRegisterParcel(request),
    )
    .post("/v1/parcels/:id/notify", async ({ request, params }) => handleNotifyParcel(request, params.id))
    .patch("/v1/parcels/:id/deliver", async ({ request, params }) => handleDeliverParcel(request, params.id))
    .patch("/v1/parcels/:id/return", async ({ request, params }) => handleReturnParcel(request, params.id))
    .get("/v1/common-areas", async ({ request }) =>
      handleListCommonAreas(request),
    )
    .get("/v1/common-areas/:id/blackouts", async ({ request, params }) =>
      handleListReservationBlackouts(request, params.id),
    )
    .post("/v1/common-areas/:id/blackouts", async ({ request, params }) =>
      handleCreateReservationBlackout(request, params.id),
    )
    .delete("/v1/common-areas/:id/blackouts/:blackoutId", async ({ request, params }) =>
      handleRemoveReservationBlackout(request, params.id, params.blackoutId),
    )
    .get("/v1/reservations", async ({ request }) =>
      handleListReservations(request),
    )
    .get("/v1/reservations/mine", async ({ request }) =>
      handleListMyReservations(request),
    )
    .post("/v1/reservations", async ({ request }) =>
      handleCreateReservation(request),
    )
    .post("/v1/reservations/reminders", async ({ request }) =>
      handleEmitReservationReminders(request),
    )
    .post("/v1/reservations/:id/approve", async ({ request, params }) =>
      handleApproveReservation(request, params.id),
    )
    .post("/v1/reservations/:id/reject", async ({ request, params }) =>
      handleRejectReservation(request, params.id),
    )
    .post("/v1/reservations/:id/cancel", async ({ request, params }) =>
      handleCancelReservation(request, params.id),
    )
    .post("/v1/convivencia/cases", async ({ request }) =>
      runInRequestTx(() => handleOpenConvivenciaCase(request)),
    )
    .get("/v1/convivencia/cases/:id", async ({ request, params }) =>
      runInRequestTx(() => handleGetConvivenciaCase(request, params.id)),
    )
    .get("/v1/convivencia/cases/:id/events", async ({ request, params }) =>
      runInRequestTx(() => handleListConvivenciaEvents(request, params.id)),
    )
    .get("/v1/convivencia/cases/:id/fine-proposal", async ({ request, params }) =>
      runInRequestTx(() => handleConvivenciaFineProposal(request, params.id)),
    )
    .post("/v1/convivencia/cases/:id/notify", async ({ request, params }) =>
      runInRequestTx(() => handleNotifyConvivenciaCase(request, params.id)),
    )
    .post("/v1/convivencia/cases/:id/descargos", async ({ request, params }) =>
      runInRequestTx(() => handleSubmitDescargos(request, params.id)),
    )
    .post("/v1/convivencia/cases/:id/committee", async ({ request, params }) =>
      runInRequestTx(() => handleRecordConvivenciaCommittee(request, params.id)),
    )
    .post("/v1/convivencia/cases/:id/decision", async ({ request, params }) =>
      runInRequestTx(() => handleDecideConvivenciaCase(request, params.id)),
    )
    .post("/v1/convivencia/cases/:id/appeal", async ({ request, params }) =>
      runInRequestTx(() => handleAppealConvivenciaCase(request, params.id)),
    )
    .post("/v1/convivencia/cases/:id/appeal/resolve", async ({ request, params }) =>
      runInRequestTx(() => handleResolveConvivenciaAppeal(request, params.id)),
    )
    .post("/v1/convivencia/cases/:id/close", async ({ request, params }) =>
      runInRequestTx(() => handleCloseConvivenciaCase(request, params.id)),
    )
    .get("/v1/workforce/tasks", async ({ request }) =>
      handleListWorkTasks(request),
    )
    .patch("/v1/workforce/tasks/:id", async ({ request, params }) =>
      handlePatchWorkTask(request, params.id),
    )
    .get("/v1/security/incidents", async ({ request }) =>
      handleListSecurityIncidents(request),
    )
    .post("/v1/security/incidents", async ({ request }) =>
      handleCreateSecurityIncident(request),
    )
    .get("/v1/wifi/credentials", async ({ request }) => runInRequestTx(() => handleListWifiCredentials(request)))
    .post("/v1/wifi/credentials", async ({ request }) => runInRequestTx(() => handleCreateWifiCredential(request)))
    .put("/v1/wifi/credentials/:id/password", async ({ request, params }) =>
      runInRequestTx(() => handleChangeWifiPassword(request, params.id)),
    )
    .delete("/v1/wifi/credentials/:id", async ({ request, params }) =>
      runInRequestTx(() => handleRevokeWifiCredential(request, params.id)),
    )
    .post("/v1/wifi/nas-devices", async ({ request }) => runInRequestTx(() => handleCreateNasDevice(request)))
    .post("/v1/wifi/nas-devices/:id/rotate-api-key", async ({ request, params }) =>
      runInRequestTx(() => handleRotateNasApiKey(request, params.id)),
    )
    .post("/v1/wifi/nas-devices/:id/rotate-radius-secret", async ({ request, params }) =>
      runInRequestTx(() => handleRotateRadiusSecret(request, params.id)),
    )
    .get("/v1/internal/wifi/portal/:coproperty_id/banner", async ({ request, params }) =>
      runInRequestTx(() => handlePortalBanner(request, params.coproperty_id)),
    )
    .post("/v1/internal/radius/:coproperty_id/authorize", async ({ request, params }) =>
      runInRequestTx(() => handleRadiusAuthorize(request, params.coproperty_id)),
    )
    // M53 anti-fraude core (docs/specs/modulos/M53-anti-fraude.md §6): evaluate an act before it takes effect, and decide holds.
    // No request-wide transaction here: the handlers check the role first (no database for a denied call), and every
    // data access in modules/fraud/service.ts opens its own tenant transaction through withTenantContext.
    .post("/v1/fraud/assessments", async ({ request }) => handleEvaluateAct(request))
    .get("/v1/fraud/holds", async ({ request }) => handleListHolds(request))
    .get("/v1/fraud/holds/:id", async ({ request, params }) => handleGetHold(request, params.id))
    .post("/v1/fraud/holds/:id/release", async ({ request, params }) => handleReleaseHold(request, params.id))
    .post("/v1/fraud/holds/:id/reject", async ({ request, params }) => handleRejectHold(request, params.id))
    // Edge appliance pairing (ADR-031, M71 P2): announce and status are public by design, claim needs a tenant role.
    // The public routes open no request transaction: the pairing service takes its own connection for the app-role
    // transaction, and holding one connection in runInRequestTx while taking another starves the pool (M43 pool test).
    .post("/v1/edge/announce", ({ request }) => handleEdgeAnnounce(request))
    .get("/v1/edge/announce/status", ({ request }) => handleEdgeAnnounceStatus(request))
    .post("/v1/seguridad/video/pairing/claim", async ({ request }) =>
      runInRequestTx(() => handleClaimEdgePairing(request)),
    )
    .get("/v1/wifi/event-credentials", async ({ request }) => runInRequestTx(() => handleListEventCredentials(request)))
    .post("/v1/wifi/event-credentials/:id/regenerate", async ({ request, params }) =>
      runInRequestTx(() => handleRegenerateEventPassword(request, params.id)),
    )
    .get("/v1/wifi/guest-password", async ({ request }) => runInRequestTx(() => handleGuestPasswordWidget(request)))
    .get("/v1/documents/folders", async ({ request }) => runInRequestTx(() => handleListFolders(request)))
    .post("/v1/documents/assets", async ({ request }) => runInRequestTx(() => handleCreateAsset(request)))
    .get("/v1/documents/assets", async ({ request }) => runInRequestTx(() => handleListAssets(request)))
    .get("/v1/documents/assets/:id", async ({ request, params }) => runInRequestTx(() => handleGetAsset(request, params.id)))
    .delete("/v1/documents/assets/:id", async ({ request, params }) => runInRequestTx(() => handleDeleteAsset(request, params.id)))
    .post("/v1/documents/assets/:id/versions", async ({ request, params }) =>
      runInRequestTx(() => handleAddVersion(request, params.id)),
    )
    .post("/v1/documents/assets/:id/submit-review", async ({ request, params }) =>
      runInRequestTx(() => handleSubmitReview(request, params.id)),
    )
    .post("/v1/documents/assets/:id/return-draft", async ({ request, params }) =>
      runInRequestTx(() => handleReturnToDraft(request, params.id)),
    )
    .post("/v1/documents/assets/:id/approve", async ({ request, params }) => runInRequestTx(() => handleApprove(request, params.id)))
    .post("/v1/documents/assets/:id/publish", async ({ request, params }) => runInRequestTx(() => handlePublish(request, params.id)))
    .post("/v1/documents/assets/:id/archive", async ({ request, params }) => runInRequestTx(() => handleArchive(request, params.id)))
    .get("/v1/documents/assets/:id/download", async ({ request, params }) => runInRequestTx(() => handleDownload(request, params.id)))
    .get("/v1/documents/assets/:id/access-log", async ({ request, params }) =>
      runInRequestTx(() => handleAccessLog(request, params.id)),
    )
    .post("/v1/documents/assets/:id/signature-requests", async ({ request, params }) =>
      runInRequestTx(() => handleSignatureRequest(request, params.id)),
    )
    .post("/v1/documents/drive-links", async ({ request }) => runInRequestTx(() => handleDriveLink(request)))
    .get("/v1/documents/files/:coproperty_id/:grant_id", async ({ request, params }) =>
      handleFile(request, params.coproperty_id, params.grant_id),
    )
    // M23 patrimonio y activos (docs/specs/modulos/M23-patrimonio.md §6). Capabilities per role live in patrimonio/rules.ts.
    .get("/v1/patrimonio/assets", async ({ request }) => runInRequestTx(() => handleListPatrimonioAssets(request)))
    .post("/v1/patrimonio/assets", async ({ request }) => runInRequestTx(() => handleCreatePatrimonioAsset(request)))
    .get("/v1/patrimonio/assets/:id", async ({ request, params }) => runInRequestTx(() => handleGetPatrimonioAsset(request, params.id)))
    .patch("/v1/patrimonio/assets/:id", async ({ request, params }) => runInRequestTx(() => handlePatchAsset(request, params.id)))
    .post("/v1/patrimonio/assets/:id/decommission", async ({ request, params }) =>
      runInRequestTx(() => handleDecommissionAsset(request, params.id)),
    )
    .get("/v1/patrimonio/assets/:id/activity", async ({ request, params }) => runInRequestTx(() => handleListActivity(request, params.id)))
    .get("/v1/patrimonio/assets/:id/work-orders", async ({ request, params }) =>
      runInRequestTx(() => handleListWorkLinks(request, params.id)),
    )
    .post("/v1/patrimonio/assets/:id/work-orders", async ({ request, params }) =>
      runInRequestTx(() => handleLinkWorkTask(request, params.id)),
    )
    .post("/v1/patrimonio/assets/:id/work-orders/:link_id/unlink", async ({ request, params }) =>
      runInRequestTx(() => handleUnlinkWorkTask(request, params.id, params.link_id)),
    )
    .get("/v1/patrimonio/assets/:id/documents", async ({ request, params }) =>
      runInRequestTx(() => handleListDocumentLinks(request, params.id)),
    )
    .post("/v1/patrimonio/assets/:id/documents", async ({ request, params }) => runInRequestTx(() => handleLinkDocument(request, params.id)))
    .delete("/v1/patrimonio/assets/:id/documents/:link_id", async ({ request, params }) =>
      runInRequestTx(() => handleUnlinkDocument(request, params.id, params.link_id)),
    )
    .get("/v1/patrimonio/alerts", async ({ request }) => runInRequestTx(() => handlePatrimonioAlerts(request)))
    .get("/v1/patrimonio/reports/summary", async ({ request }) => runInRequestTx(() => handleSummaryReport(request)))
    .get("/v1/patrimonio/export/inventory.csv", async ({ request }) => runInRequestTx(() => handleExportInventory(request)))
    // M26 seguros y riesgos (docs/specs/modulos/M26-seguros.md §6). Every route checks its role cell before loading an entity.
    .get("/v1/insurance/policies", async ({ request }) => runInRequestTx(() => handleListPolicies(request)))
    .post("/v1/insurance/policies", async ({ request }) => runInRequestTx(() => handleCreatePolicy(request)))
    .get("/v1/insurance/policies/:id", async ({ request, params }) => runInRequestTx(() => handleGetPolicy(request, params.id)))
    .post("/v1/insurance/policies/:id/renewals", async ({ request, params }) =>
      runInRequestTx(() => handleRenewPolicy(request, params.id)),
    )
    .post("/v1/insurance/policies/:id/cancel", async ({ request, params }) =>
      runInRequestTx(() => handleCancelPolicy(request, params.id)),
    )
    .post("/v1/insurance/policies/:id/assets", async ({ request, params }) =>
      runInRequestTx(() => handleLinkPolicyAsset(request, params.id)),
    )
    .post("/v1/insurance/policies/:id/commissions", async ({ request, params }) =>
      runInRequestTx(() => handleCommission(request, params.id)),
    )
    .get("/v1/insurance/claims", async ({ request }) => runInRequestTx(() => handleListClaims(request)))
    .post("/v1/insurance/claims", async ({ request }) => runInRequestTx(() => handleOpenClaim(request)))
    .get("/v1/insurance/claims/:id", async ({ request, params }) => runInRequestTx(() => handleGetClaim(request, params.id)))
    .patch("/v1/insurance/claims/:id/status", async ({ request, params }) =>
      runInRequestTx(() => handleChangeClaimStatus(request, params.id)),
    )
    .patch("/v1/insurance/claims/:id/payee", async ({ request, params }) =>
      runInRequestTx(() => handleChangeClaimPayee(request, params.id)),
    )
    .post("/v1/insurance/claims/:id/payments", async ({ request, params }) =>
      runInRequestTx(() => handleRecordClaimPayment(request, params.id)),
    )
    .post("/v1/insurance/claims/:id/documents", async ({ request, params }) =>
      runInRequestTx(() => handleAttachClaimDocument(request, params.id)),
    )
    .get("/v1/insurance/risk-matrix-items", async ({ request }) => runInRequestTx(() => handleListRiskItems(request)))
    .post("/v1/insurance/risk-matrix-items", async ({ request }) => runInRequestTx(() => handleCreateRiskItem(request)))
    .put("/v1/insurance/risk-matrix-items/:id", async ({ request, params }) =>
      runInRequestTx(() => handleUpdateRiskItem(request, params.id)),
    )
    .get("/v1/oncall-contacts", async ({ request }) => runInRequestTx(() => handleListOncallContacts(request)))
    .post("/v1/oncall-contacts", async ({ request }) => runInRequestTx(() => handleCreateOncallContact(request)))
    .patch("/v1/oncall-contacts/:id", async ({ request, params }) =>
      runInRequestTx(() => handleUpdateOncallContact(request, params.id)),
    )
    .delete("/v1/oncall-contacts/:id", async ({ request, params }) =>
      runInRequestTx(() => handleDeleteOncallContact(request, params.id)),
    )
    .get("/v1/workforce/teams", async ({ request }) => runInRequestTx(() => handleListStaffTeams(request)))
    .post("/v1/workforce/staff", async ({ request }) => runInRequestTx(() => handleCreateStaffMember(request)))
    .get("/v1/workforce/staff", async ({ request }) => runInRequestTx(() => handleListStaffMembers(request)))
    .get("/v1/workforce/staff/me", async ({ request }) => runInRequestTx(() => handleGetOwnStaff(request)))
    .post("/v1/attendance/time-entries", async ({ request }) => runInRequestTx(() => handleCreateTimeEntry(request)))
    .get("/v1/attendance/time-entries", async ({ request }) => runInRequestTx(() => handleListOwnTimeEntries(request)))
    .get("/v1/attendance/policy", async ({ request }) => runInRequestTx(() => handleGetAttendancePolicy(request)))
    .put("/v1/attendance/policy", async ({ request }) => runInRequestTx(() => handleUpsertAttendancePolicy(request)))
    .post("/v1/attendance/posts", async ({ request }) => runInRequestTx(() => handleCreateAttendancePost(request)))
    .get("/v1/attendance/posts", async ({ request }) => runInRequestTx(() => handleListAttendancePosts(request)))
    .post("/v1/attendance/shifts", async ({ request }) => runInRequestTx(() => handleCreateAttendanceShift(request)))
    .get("/v1/attendance/shifts", async ({ request }) => runInRequestTx(() => handleListAttendanceShifts(request)))
    .patch("/v1/attendance/shifts/:id", async ({ request, params }) =>
      runInRequestTx(() => handleUpdateAttendanceShift(request, params.id)),
    )
    .post("/v1/attendance/exceptions", async ({ request }) => runInRequestTx(() => handleCreateAttendanceException(request)))
    .get("/v1/attendance/exceptions", async ({ request }) => runInRequestTx(() => handleListAttendanceExceptions(request)))
    .post("/v1/attendance/exceptions/:id/decision", async ({ request, params }) =>
      runInRequestTx(() => handleDecideAttendanceException(request, params.id)),
    )
    .post("/v1/attendance/overtime-pre-approvals", async ({ request }) =>
      runInRequestTx(() => handleCreateOvertimePreApproval(request)),
    )
    .get("/v1/attendance/overtime-pre-approvals", async ({ request }) =>
      runInRequestTx(() => handleListOvertimePreApprovals(request)),
    )
    .post("/v1/attendance/overtime-pre-approvals/:id/decision", async ({ request, params }) =>
      runInRequestTx(() => handleDecideOvertimePreApproval(request, params.id)),
    )
    .get("/v1/fiscal/emisores/:emisorId/fila", async ({ request }) => runInRequestTx(() => handleListFiscalQueue(request)))
    .post("/v1/fiscal/emisores/:emisorId/fila", async ({ request }) => runInRequestTx(() => handleCreateFiscalQueueItem(request)))
    .post("/v1/fiscal/emisores/:emisorId/fila/:itemId/registro", async ({ request, params }) => runInRequestTx(() => handleRegisterFiscalQueueItem(request, params.itemId)))
    .post("/v1/fiscal/emisores/:emisorId/fila/:itemId/faturar", async ({ request, params }) => runInRequestTx(() => handleBillFiscalQueueItem(request, params.itemId)))
    .post("/v1/fiscal/emisores/:emisorId/fila/:itemId/event", async ({ request, params }) => runInRequestTx(() => handleFiscalQueueEvent(request, params.itemId)))
    .post("/v1/workforce/staff/:id/assignments", async ({ request, params }) =>
      runInRequestTx(() => handleCreateStaffAssignment(request, params.id)),
    )
    .patch("/v1/workforce/staff/:id/assignments/:aid", async ({ request, params }) =>
      runInRequestTx(() => handleUpdateStaffAssignment(request, params.id, params.aid)),
    )
    .post("/v1/gaos/runs", async ({ request }) => runInRequestTx(() => handleOpenAiRun(request)))
    .post("/v1/gaos/runs/:id/tool-calls", async ({ request, params }) =>
      runInRequestTx(() => handleRecordToolCall(request, params.id)),
    )
    .post("/v1/gaos/runs/:id/approval-requests", async ({ request, params }) =>
      runInRequestTx(() => handleRequestApproval(request, params.id)),
    )
    .post("/v1/gaos/runs/:id/complete", async ({ request, params }) =>
      runInRequestTx(() => handleCompleteRun(request, params.id)),
    )
    .get("/v1/gaos/runs/:id", async ({ request, params }) => runInRequestTx(() => handleGetAiRun(request, params.id)))
    .post("/v1/gaos/runs/:id/cancel", async ({ request, params }) =>
      runInRequestTx(() => handleCancelAiRun(request, params.id)),
    )
    .post("/v1/gaos/approval-requests/:id/decision", async ({ request, params }) =>
      runInRequestTx(() => handleDecideApproval(request, params.id)),
    )
    .post("/v1/gaos/kill-switch", async ({ request }) => runInRequestTx(() => handleEngageKillSwitch(request)))
    .get("/v1/gaos/kill-switch", async ({ request }) => runInRequestTx(() => handleListKillSwitches(request)))
    .post("/v1/gaos/kill-switch/:id/release", async ({ request, params }) =>
      runInRequestTx(() => handleReleaseKillSwitch(request, params.id)),
    )
    .post("/v1/gaos/runs/:id/pause", async ({ request, params }) => runInRequestTx(() => handlePauseAiRun(request, params.id)))
    .post("/v1/gaos/runs/:id/resume", async ({ request, params }) => runInRequestTx(() => handleResumeAiRun(request, params.id)))
    .get("/v1/gaos/approvals", async ({ request }) => runInRequestTx(() => handleListAiApprovals(request)))
    .post("/v1/gaos/mandates", async ({ request }) => runInRequestTx(() => handleCreateMandate(request)))
    .post("/v1/gaos/mandates/:id/suspend", async ({ request, params }) =>
      runInRequestTx(() => handleChangeMandateStatus(request, params.id, "suspended")),
    )
    .post("/v1/gaos/mandates/:id/revoke", async ({ request, params }) =>
      runInRequestTx(() => handleChangeMandateStatus(request, params.id, "revoked")),
    )
    .post("/v1/gaos/mandates/:id/token", async ({ request, params }) =>
      runInRequestTx(() => handleIssueAgentToken(request, params.id)),
    )
    .post("/v1/gaos/kill-switch/:id/release-requests", async ({ request, params }) =>
      runInRequestTx(() => handleRequestKillSwitchRelease(request, params.id)),
    )
    .get("/v1/gaos/tasks", async ({ request }) => runInRequestTx(() => handleListAiTasks(request)))
    .get("/v1/gaos/agents", async ({ request }) => runInRequestTx(() => handleListAgents(request)))
    .get("/v1/gaos/agents/:id", async ({ request, params }) => runInRequestTx(() => handleGetAgent(request, params.id)))
    .post("/v1/gaos/drafts/:id/confirm", async ({ request, params }) =>
      runInRequestTx(() => handleConfirmDraft(request, params.id)),
    )
    .get("/v1/gaos/admin/usage", async ({ request }) => handleGaosAdminUsage(request))
    .post("/v1/platform/ai/kill-switch", async ({ request }) => handleEngageGlobalKillSwitch(request))
    .get("/v1/intranet/posts", async ({ request }) => runInRequestTx(() => handleListPosts(request)))
    .get("/v1/intranet/posts/manage", async ({ request }) => runInRequestTx(() => handleManagePosts(request)))
    .post("/v1/intranet/posts", async ({ request }) => runInRequestTx(() => handleCreatePost(request)))
    .patch("/v1/intranet/posts/:id", async ({ request, params }) =>
      runInRequestTx(() => handleUpdatePost(request, params.id)),
    )
    .get("/v1/intranet/events", async ({ request }) => runInRequestTx(() => handleListEvents(request)))
    .post("/v1/intranet/events", async ({ request }) => runInRequestTx(() => handleCreateEvent(request)))
    .patch("/v1/intranet/events/:id", async ({ request, params }) =>
      runInRequestTx(() => handleUpdateEvent(request, params.id)),
    )
    .put("/v1/intranet/events/:id/rsvp", async ({ request, params }) =>
      runInRequestTx(() => handleRsvp(request, params.id)),
    )
    .get("/v1/intranet/events/:id/ics", async ({ request, params }) =>
      runInRequestTx(() => handleEventIcs(request, params.id)),
    )
    .get("/v1/platform/coproperties", async ({ request }) =>
      handleListPlatformCoproperties(request),
    )
    .get("/v1/platform/finance/coproperties", async ({ request }) => handleFinanceCoproperties(request))
    .post("/v1/platform/sales/leads", async ({ request }) => handleCreateLead(request))
    .patch("/v1/platform/sales/leads/:id/stage", async ({ request, params }) => handleSetLeadStage(request, params.id))
    .post("/v1/platform/sales/leads/:id/won", async ({ request, params }) => handleWinLead(request, params.id))
    .get("/v1/platform/sales/pipeline", async ({ request }) => handlePipeline(request))
    .post("/v1/platform/sales/leads/:id/proposals", async ({ request, params }) => handleCreateProposal(request, params.id))
    .get("/v1/platform/sales/leads/:id/proposals", async ({ request, params }) => handleListProposals(request, params.id))
    .patch("/v1/platform/sales/proposals/:id/status", async ({ request, params }) => handleSetProposalStatus(request, params.id))
    .post("/v1/platform/sales/leads/:id/contact-reveal", async ({ request, params }) => handleContactReveal(request, params.id))
    .post("/v1/platform/onboarding/runs", async ({ request }) => handleStartRun(request))
    .get("/v1/platform/onboarding/runs/:id", async ({ request, params }) => handleGetRun(request, params.id))
    .post("/v1/platform/onboarding/runs/:id/steps/:code/retry", async ({ request, params }) =>
      handleRetryStep(request, params.id, params.code))
    .post("/v1/platform/onboarding/runs/:id/checklist/:item", async ({ request, params }) =>
      handleChecklistItem(request, params.id, params.item))
    .post("/v1/platform/onboarding/runs/:id/ready", async ({ request, params }) => handleReady(request, params.id))
    .get("/v1/platform/sac/queue", async ({ request }) => handleListPlatformSacTickets(request))
    .get("/v1/platform/sac/tickets/:id", async ({ request, params }) => handleGetPlatformSacTicket(request, params.id))
    .get("/v1/platform/ops/health", async ({ request }) => handleHealth(request))
    .post("/v1/platform/ops/incidents", async ({ request }) => handleOpenIncident(request))
    .patch("/v1/platform/ops/incidents/:id", async ({ request, params }) => handleMoveIncident(request, params.id))
    .patch("/v1/platform/ops/flags/:key", async ({ request, params }) => handleSetFlag(request, params.key))
    .post("/v1/platform/ops/jobs/:code/retry", async ({ request, params }) => handleRetryJob(request, params.code))
    .get("/v1/platform/clients", async ({ request }) => handleListClients(request))
    .get("/v1/platform/clients/:id", async ({ request, params }) => handleGetClient(request, params.id))
    .get("/v1/platform/finance/invoices", async ({ request }) => handleListInvoices(request))
    .post("/v1/platform/finance/invoices", async ({ request }) => handleIssueInvoice(request))
    .post("/v1/platform/finance/credit-notes", async ({ request }) => handleCreditNote(request))
    .get("/v1/platform/finance/fe-documents", async ({ request }) => handleListFiscalDocuments(request))
    .post("/v1/platform/finance/fe-documents/:id/register", async ({ request, params }) => handleRegisterFiscalDocument(request, params.id))
    .get("/v1/platform/finance/mrr", async ({ request }) => handleMrr(request))
    .post("/v1/platform/clients/:id/suspend", async ({ request, params }) => handleSuspendClient(request, params.id))
    .post("/v1/platform/clients/:id/reactivate", async ({ request, params }) =>
      handleReactivateClient(request, params.id),
    )
    .get("/v1/platform/compliance/support-sessions", async ({ request }) => handleComplianceSupportSessions(request))
    .post("/v1/platform/support-sessions", async ({ request }) =>
      handleStartSupportSession(request),
    )
    .get("/v1/platform/support-sessions/active", async ({ request }) =>
      handleListActiveSupportSessions(request),
    )
    .post(PILOT_LEAD_PATH, async ({ request }) => withPilotLeadCors(request, await handlePilotLead(request)))
    // Token in the X-Vendor-Token header, never in the path (B3). No route takes the token in the path; the old shapes
    // are not routes (nginx answers them 404 as well).
    // The public routes open no request transaction: the quota and the repository each take their own connection, and
    // holding one while taking another starves the pool (see the M43 pool test). Tenant routes keep runInRequestTx.
    .get("/v1/public/vendor-bids/lookup", ({ request }) => handlePublicVendorBidLookup(request))
    .post("/v1/public/vendor-bids/submit", ({ request }) => handleSubmitVendorBid(request))
    .post("/v1/vendor-invitations", ({ request }) => runInRequestTx(() => handleCreateVendorInvitation(request)))
    .post("/v1/vendor-bids/:id/opening", ({ request, params }) =>
      openingDisabled() ?? runInRequestTx(() => handleRequestVendorBidOpening(request, params.id)))
    .post("/v1/vendor-bids/:id/opening/countersign", ({ request, params }) =>
      openingDisabled() ?? runInRequestTx(() => handleCountersignVendorBidOpening(request, params.id)))
    .get("/v1/vendor-bids", ({ request }) => runInRequestTx(() => handleListVendorBids(request)))
    // M24 proveedores, slice 1 (vendors and contracts). The path coproperty_id must equal the X-Coproperty-Id header.
    .post("/v1/coproperties/:coproperty_id/vendors", ({ request, params }) =>
      runInRequestTx(() => handleCreateVendor(request, params.coproperty_id)))
    .get("/v1/coproperties/:coproperty_id/vendors", ({ request, params }) =>
      runInRequestTx(() => handleListVendors(request, params.coproperty_id)))
    .get("/v1/coproperties/:coproperty_id/vendors/:vendor_id", ({ request, params }) =>
      runInRequestTx(() => handleGetVendor(request, params.coproperty_id, params.vendor_id)))
    .patch("/v1/coproperties/:coproperty_id/vendors/:vendor_id", ({ request, params }) =>
      runInRequestTx(() => handlePatchVendor(request, params.coproperty_id, params.vendor_id)))
    .post("/v1/coproperties/:coproperty_id/vendors/:vendor_id/unblock", ({ request, params }) =>
      runInRequestTx(() => handleUnblockVendor(request, params.coproperty_id, params.vendor_id)))
    .post("/v1/coproperties/:coproperty_id/vendors/:vendor_id/contracts", ({ request, params }) =>
      runInRequestTx(() => handleCreateContract(request, params.coproperty_id, params.vendor_id)))
    .get("/v1/coproperties/:coproperty_id/vendors/:vendor_id/contracts", ({ request, params }) =>
      runInRequestTx(() => handleListContracts(request, params.coproperty_id, params.vendor_id)))
    .all("/api/auth/*", ({ request }) => authHandler(request))
    .get("/v1/me", ({ user }) => ({ id: user.id, email: user.email, name: user.name }), { auth: true })
    .get("/v1/unit-kinds", () => listUnitKinds(), { auth: true })
    .get("/v1/payments/wompi/merchant-config", async () =>
      handleWompiMerchantConfig(wompiConfig),
    )
    .post("/v1/payments/wompi/checkout-signature", async ({ request }) =>
      runInRequestTx(() => handleWompiCheckoutSignature(request, wompiConfig)))
    .get("/v1/push/vapid-public-key", async ({ request }) => runInRequestTx(() => handleVapidPublicKey(request)))
    .post("/v1/push/subscriptions", async ({ request }) => runInRequestTx(() => handleSubscribePush(request)))
    .delete("/v1/push/subscriptions", async ({ request }) => runInRequestTx(() => handleUnsubscribePush(request)))
    .post("/v1/livekit/webhook", async ({ request }) => handleLiveKitWebhook(request, loadLiveKitConfig()))
    .post("/v1/webhooks/wompi", async ({ request }) =>
      handleWompiWebhook(request, wompiConfig, undefined, { settle: settleWompiTransaction }),
    )
    .get("/v1/billing/my-account", async ({ request }) =>
      runInRequestTx(() => handleMyAccount(request)),
    )
    .get("/v1/billing/units/:unitId/statement", async ({ request, params }) =>
      runInRequestTx(() => handleUnitStatement(request, params.unitId)),
    )
    .get("/.well-known/oauth-protected-resource/mcp", ({ request }) =>
      handleProtectedResourceMetadata(request),
    )
    .get("/.well-known/oauth-authorization-server", ({ request }) =>
      handleAuthorizationServerMetadata(request),
    )
    .get("/.well-known/gestiaph-mcp-client.json", ({ request }) =>
      handleMcpClientMetadata(request),
    )
    .get("/.well-known/agent-card.json", ({ request }) =>
      handleAgentCard(request),
    )
    // MCP discovery endpoints (initialize, tools/list) are public per spec; no tenant tx needed.
    .post("/v1/agents/mcp", async ({ request }) => handleMcpPost(request))
    .get("/v1/agents/mcp", async ({ request }) => handleMcpGet(request))
    // OAuth-not-ready routes: return 501 without DB transaction.
    .post("/v1/agents/oauth/authorize", () => handleOAuthNotReady())
    .post("/v1/agents/oauth/token", () => handleOAuthNotReady())
    .post("/v1/agents/oauth/register", () => handleOAuthNotReady())
    // GET /v1/agents — tenant agents directory (mandates projection; same payload as /v1/gaos/agents).
    .get("/v1/agents", async ({ request }) => runInRequestTx(() => handleListAgents(request)))
    .post("/v1/agents/tool/:toolId", async ({ request, params }) =>
      handleToolInvoke(request, params.toolId),
    )
    // OpenBot MCP discovery endpoints — public, no tenant tx.
    .post("/v1/integrations/openbot/mcp", async ({ request }) =>
      handleMcpPost(request),
    )
    .get("/v1/integrations/openbot/mcp", async ({ request }) =>
      handleMcpGet(request),
    )
    .post("/v1/integrations/openbot/oauth/authorize", () =>
      handleOAuthNotReady(),
    )
    .post("/v1/integrations/openbot/oauth/token", () => handleOAuthNotReady())
    .post("/v1/integrations/openbot/oauth/register", () =>
      handleOAuthNotReady(),
    )
    .post("/v1/integrations/openbot/tool/:toolId", async ({ request, params }) =>
      handleToolInvoke(request, params.toolId),
    );
}
