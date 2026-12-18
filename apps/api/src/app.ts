import { listUnitKinds } from "./modules/catalog/unit-kinds.ts";
import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { authMacro } from "./auth/session.ts";
import { DEV_NODE_ENVS, env } from "./env.ts";
import { openapi } from "@elysiajs/openapi";
import { handleAppError } from "./app-errors.ts";
import { buildRouteList } from "./openapi/route-list.ts";
import { createLivenessBody, createReadinessBody, createStatusSummaryBody } from "./health.ts";
import { logError } from "./observability/logger.ts";
import {
  httpRed,
  markRequestStart,
  metricsAuthorized,
  recordRequest,
  assignRequestId,
  requestIdOf,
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
import { handleGetPreferences, handlePutPreferences } from "./account/preferences.ts";
import { handleMintCallToken } from "./livekit/handlers.ts";
import { handleRecordingConsent, handleRecordingStart } from "./livekit/recording-handlers.ts";
import { handleSubscribePush, handleUnsubscribePush, handleVapidPublicKey } from "./push/handlers.ts";
import { handleCreateWalkieChannel, handleListWalkieChannels } from "./livekit/walkie-channels.ts";
import { handleAddWalkieMember, handleRemoveWalkieMember } from "./livekit/walkie-members.ts";
import { handleLiveKitWebhook } from "./livekit/webhooks.ts";
import { loadLiveKitConfig } from "./livekit/config.ts";
import { handleRaiseSecurityAlert } from "./security/alert-handlers.ts";
import {
  anonymousBucket,
  anonymousRateLimitKey,
  hasClientIp,
  type AnonymousBucket,
  type AnonymousRateLimiter,
} from "./security/rate-limit-anonymous.ts";
import { consumePublicQuota } from "./security/public-rate-limit.ts";
import { handleUnlockDoor } from "./access/door-unlock-handlers.ts";
import { handleAcceptInvitation, handleCreateBatchInvitationsByUnit, handleCreateInvitation } from "./tenant/invitations.ts";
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
  handleBeginClosingClient,
  handleFinishClosingClient,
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
  handleCancelRun,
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
  handleExportUnits,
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
  fiscalEmisorPreflight,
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

// Route map served by GET /v1 is generated from ROUTE_CATALOG (openapi/route-list.ts), the single source
// the OpenAPI builder reads. Outside development/test it is omitted: that endpoint is unauthenticated.
const ROUTE_LIST_VISIBLE = DEV_NODE_ENVS[env.NODE_ENV] === true;

/** Origin (scheme://host:port) of an absolute URL, or null when the value does not parse. */
function originOf(value: string): string | null {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

/**
 * Origins a browser may mutate /v1 from (RF-172, #444): the web app and the auth origin. Requests without
 * an Origin header are non-browser clients (webhooks, tokens, agents) and pass; a present Origin that is
 * not trusted is refused before any handler runs. The pilot-lead route is exempt: it has its own origin
 * (the marketing site) and never takes credentials.
 */
const TRUSTED_MUTATION_ORIGINS = new Set(
  [originOf(env.WEB_ORIGIN), originOf(env.BETTER_AUTH_URL)].filter((o): o is string => o !== null),
);
const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** Request body cap (RF-055, #339): 1 MiB for every mutation body except the exemptions below. */
export const MAX_BODY_BYTES = 1024 * 1024;

/** Route whose handler streams its own bounded reader (1 MiB), so the generic cap leaves it alone. */
const SELF_BOUNDED_BODY_PATH = "/v1/onboarding/imports";

/** Document upload routes: the only multipart routes, under their larger handler limit. */
const DOCUMENT_UPLOAD_PATH = /^\/v1\/documents\/assets(?:\/[^/]+\/versions)?$/;

/**
 * Whether a request body exceeds MAX_BODY_BYTES. Handlers read bodies with request.json()/text()
 * regardless of the declared content type, so the cap is content-type agnostic; the exemptions are
 * the document upload routes (multipart under their larger handler limit) and the CSV import above. The
 * declared Content-Length decides when present; otherwise the cloned body is counted without
 * storing it and the count stops past the cap, so an undeclared (chunked) body cannot smuggle past
 * the limit. Exported for tests.
 */
export async function requestBodyTooLarge(request: Request) {
  const { pathname } = new URL(request.url);
  if (pathname === SELF_BOUNDED_BODY_PATH) return false;
  const media = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
  // The multipart exemption is scoped to the document upload routes: a multipart label on any
  // other route still counts toward the cap.
  if (media === "multipart/form-data" && DOCUMENT_UPLOAD_PATH.test(pathname)) return false;
  const declaredRaw = request.headers.get("content-length");
  if (declaredRaw !== null) {
    const declared = Number(declaredRaw);
    if (Number.isFinite(declared)) return declared > MAX_BODY_BYTES;
  }
  if (!request.body) return false;
  try {
    const reader = request.clone().body?.getReader();
    if (!reader) return false;
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return false;
      total += value?.byteLength ?? 0;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        return true;
      }
    }
  } catch {
    return false;
  }
}

/** Browser hardening headers on every response (RF-172, #444). HSTS only in production (https there). */
function applySecurityHeaders(headers: Headers): void {
  headers.set("x-content-type-options", "nosniff");
  headers.set("x-frame-options", "DENY");
  headers.set("referrer-policy", "no-referrer");
  if (env.NODE_ENV === "production") {
    headers.set("strict-transport-security", "max-age=31536000; includeSubDomains");
  }
}

/**
 * Admission for one anonymous request. The quota bounds traffic and is not a gate: when its store fails, the request
 * is admitted and the failure logged, so a database outage does not turn public forms and webhooks into 500s
 * (nginx's zone still applies at the edge).
 */
async function admitAnonymous(
  limiter: AnonymousRateLimiter,
  request: Request,
  bucket: AnonymousBucket,
): Promise<boolean> {
  try {
    return await limiter.consume(anonymousRateLimitKey(request, bucket), bucket.limit);
  } catch (error) {
    logError("anonymous_rate_limit_unavailable", { bucket: bucket.name }, error);
    return true;
  }
}

export function createApp(
  options: {
    isDraining?: () => boolean;
    isOpeningEnabled?: () => boolean;
    anonymousRateLimiter?: AnonymousRateLimiter;
  } = {},
) {
  // M43 opening gate (spec §8/§9, condition B): off means the two opening routes answer 503 before auth or any DB
  // access. The default reads the flag per request; tests pass their own function.
  const isOpeningEnabled = options.isOpeningEnabled ?? (() => vendorBidOpeningEnabled());
  const openingDisabled = (): Response | null => openingDisabledResponse(isOpeningEnabled());
  const anonymousLimiter =
    options.anonymousRateLimiter ?? { consume: (key, limit) => consumePublicQuota(key, limit) };

  // Shared by /health, /readyz and the status summary: during shutdown it fails fast so load balancers
  // stop routing here (see shutdown.ts), and the statement is bounded server-side (1 s) inside its own
  // transaction so a slow database frees the pooled connection at the deadline (RF-173 P2-1).
  const databaseProbe = async () => {
    if (options.isDraining?.()) throw new Error("shutting down");
    await db.transaction(async (tx) => {
      await tx.execute(sql`set local statement_timeout = '1000'`);
      await tx.execute(sql`select 1`);
    });
  };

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
    // The global CORS sets Allow-Credentials on every answer, including this route's POST. The public form never takes
    // credentials, so strip the header from its answer too (the preflight above already does).
    .onAfterHandle(({ request, set }) => {
      if (new URL(request.url).pathname === PILOT_LEAD_PATH) delete set.headers["access-control-allow-credentials"];
    })
    // Origin gate for state-changing /v1 calls (RF-172, #444). CORS alone does not stop a cross-site form
    // POST from reaching a handler; a present-but-untrusted Origin is refused here, in the canonical body.
    .onRequest(({ request }) => {
      if (!MUTATION_METHODS.has(request.method)) return;
      const { pathname } = new URL(request.url);
      if (!pathname.startsWith("/v1") || pathname === PILOT_LEAD_PATH) return;
      const origin = request.headers.get("origin");
      if (origin === null) return;
      if (TRUSTED_MUTATION_ORIGINS.has(originOf(origin) ?? "")) return;
      // Early return short-circuits the later onRequest/mapResponse hooks, so this refusal carries the
      // security headers and the request id itself: every response keeps the RF-172 header contract.
      const headers = new Headers({ "x-request-id": assignRequestId(request) });
      applySecurityHeaders(headers);
      return Response.json(
        { error: "invalid_origin", message: "Origen no permitido para esta solicitud." },
        { status: 403, headers },
      );
    })
    // RF-055 (#339): anonymous routes are rate-limited by client IP, and bodies are
    // capped at 1 MiB before any handler reads them. Multipart uploads and the self-bounded
    // CSV import are exempt. Early returns carry the RF-172 headers themselves, as the origin
    // gate above does.
    .onRequest(async ({ request }) => {
      if (request.method === "OPTIONS" || request.method === "HEAD") return;
      const { pathname } = new URL(request.url);
      const bucket = anonymousBucket(pathname, request.method);
      if (bucket && hasClientIp(request)) {
        const admitted = await admitAnonymous(anonymousLimiter, request, bucket);
        if (!admitted) {
          const headers = new Headers({
            "x-request-id": assignRequestId(request),
            // The window length: an upper bound on the wait, since the shared counter does not report its reset.
            "retry-after": String(Math.ceil(bucket.limit.windowMs / 1000)),
          });
          applySecurityHeaders(headers);
          return Response.json(
            { error: "rate_limited", message: "Demasiadas solicitudes. Inténtalo más tarde." },
            { status: 429, headers },
          );
        }
      }
      if (MUTATION_METHODS.has(request.method) && (await requestBodyTooLarge(request))) {
        const headers = new Headers({ "x-request-id": assignRequestId(request) });
        applySecurityHeaders(headers);
        return Response.json(
          { error: "payload_too_large", message: "El cuerpo de la solicitud supera el límite de 1 MiB." },
          { status: 413, headers },
        );
      }
    })
    // Security headers on handler-returned Response objects (value returns are covered in onRequest below).
    .mapResponse({ as: "global" }, ({ response, set }) => {
      if (response instanceof Response) {
        applySecurityHeaders(response.headers);
        return response;
      }
      const headers = new Headers();
      applySecurityHeaders(headers);
      for (const [name, value] of headers) set.headers[name] = value;
    })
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
      // Security headers for value-returning handlers (composed from `set`); the mapResponse below covers
      // handler-returned Response objects (RF-172, #444).
      set.headers["x-content-type-options"] = "nosniff";
      set.headers["x-frame-options"] = "DENY";
      set.headers["referrer-policy"] = "no-referrer";
      if (env.NODE_ENV === "production") {
        set.headers["strict-transport-security"] = "max-age=31536000; includeSubDomains";
      }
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
      return handleAppError({ code, error, request, set, route: (ctx as { route?: string }).route });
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
      const body = await createReadinessBody({ database: databaseProbe });
      if (body.status !== "ok") set.status = 503;
      return body;
    })
    // ADR-027: liveness never touches a dependency (a database outage must not restart the process);
    // readiness is /health under its canonical name. The x-request-id header above already carries the
    // request/trace id on these responses, so no new middleware is needed.
    .get("/livez", () => createLivenessBody(), { detail: { hide: true } })
    .get("/readyz", async ({ set }) => {
      const body = await createReadinessBody({ database: databaseProbe });
      if (body.status !== "ok") set.status = 503;
      return body;
    }, { detail: { hide: true } })
    .get("/v1/status/summary", () => createStatusSummaryBody({ database: databaseProbe }), {
      detail: { hide: true },
    });
  if (env.GESTIAPH_E0_DEV_AUTH) app.get("/v1/dev/auth-status", () => runInRequestTx(() => handleDevAuthStatus()));
  return app
    .get("/v1", () => ({
      name: "GestiaPH API",
      epic: "E0",
      docs: "/health",
      ...(ROUTE_LIST_VISIBLE ? buildRouteList() : {}),
    }))
    .get("/v1/session/memberships", ({ request }) =>
      handleListMemberships(request),
    )
    .post("/v1/session/active-coproperty", async ({ request }) =>
      handleSetActiveCoproperty(request),
    )
    .post("/v1/memberships/invitations", ({ request }) => runInRequestTx(() => handleCreateInvitation(request)))
    .post("/v1/memberships/invitations/batch-by-unit", ({ request }) => runInRequestTx(() => handleCreateBatchInvitationsByUnit(request)))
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
    .get("/v1/units/export", async ({ request }) => runInRequestTx(() => handleExportUnits(request)))
    .post("/v1/units", async ({ request }) => runInRequestTx(() => handleCreateUnit(request)))
    .patch("/v1/units/:id", async ({ request, params }) => runInRequestTx(() => handleUpdateUnit(request, params.id)))
    .get("/v1/coefficients/current", async ({ request }) => runInRequestTx(() => handleGetCurrentCoefficients(request)))
    .post("/v1/coefficients/versions", async ({ request }) => runInRequestTx(() => handleCreateCoefficientVersion(request)))
    .post("/v1/coefficients/versions/:id/publish", async ({ request, params }) =>
      handlePublishCoefficientVersion(request, params.id),
    )
    .get("/v1/persons", async ({ request }) => runInRequestTx(() => handleListPersons(request)))
    .post("/v1/onboarding/imports", async ({ request }) => handleImportUnits(request))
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
    .get("/v1/fiscal/emisores/:emisorId/fila", async ({ request }) => (await fiscalEmisorPreflight(request)) ?? runInRequestTx(() => handleListFiscalQueue(request)))
    .post("/v1/fiscal/emisores/:emisorId/fila", async ({ request }) => (await fiscalEmisorPreflight(request)) ?? runInRequestTx(() => handleCreateFiscalQueueItem(request)))
    .post("/v1/fiscal/emisores/:emisorId/fila/:itemId/registro", async ({ request, params }) => (await fiscalEmisorPreflight(request)) ?? runInRequestTx(() => handleRegisterFiscalQueueItem(request, params.itemId)))
    .post("/v1/fiscal/emisores/:emisorId/fila/:itemId/faturar", async ({ request, params }) => (await fiscalEmisorPreflight(request)) ?? runInRequestTx(() => handleBillFiscalQueueItem(request, params.itemId)))
    .post("/v1/fiscal/emisores/:emisorId/fila/:itemId/event", async ({ request, params }) => (await fiscalEmisorPreflight(request)) ?? runInRequestTx(() => handleFiscalQueueEvent(request, params.itemId)))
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
    .post("/v1/platform/onboarding/runs/:id/cancel", async ({ request, params }) => handleCancelRun(request, params.id))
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
    .post("/v1/platform/clients/:id/begin-closing", async ({ request, params }) =>
      handleBeginClosingClient(request, params.id),
    )
    .post("/v1/platform/clients/:id/finish-closing", async ({ request, params }) =>
      handleFinishClosingClient(request, params.id),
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
    .get("/v1/me/preferences", ({ request }) => runInRequestTx(() => handleGetPreferences(request)))
    .put("/v1/me/preferences", ({ request }) => runInRequestTx(() => handlePutPreferences(request)))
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
    .get("/v1/agents/mcp", async ({ request, server }) => handleMcpGet(request, server))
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
    .get("/v1/integrations/openbot/mcp", async ({ request, server }) =>
      handleMcpGet(request, server),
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
