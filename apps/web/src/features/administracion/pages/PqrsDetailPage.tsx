import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ApiError } from "@/api/client.ts";
import { useActiveMembership } from "@/auth/session.ts";
import { ConfirmDialog } from "@/components/app/ConfirmDialog.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { statusTone } from "@/lib/status-tones.ts";
import { cn } from "@/lib/utils.ts";
import { esCO } from "@/locales/es-CO.ts";
import { administracionEs } from "@/locales/es-CO/administracion.ts";
import { Button, buttonVariants } from "@/ui/button.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import {
  allowedPqrsTransitions,
  canChangePqrsStatus,
  useChangePqrsStatus,
  usePqrs,
  type PqrsStatus,
} from "../api.ts";

const t = administracionEs.pqrsDetail;

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" });
}

function typeLabel(code: string): string {
  return (administracionEs.pqrsTypes as Record<string, string>)[code] ?? code;
}

function BackLink() {
  return (
    <Link
      to="/admin"
      className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "min-h-11 self-start sm:min-h-8")}
    >
      {t.back}
    </Link>
  );
}

export default function PqrsDetailPage() {
  const { id = "" } = useParams();
  const { active } = useActiveMembership();
  const query = usePqrs(id);
  const mutation = useChangePqrsStatus(id);
  const [closeOpen, setCloseOpen] = useState(false);

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-6">
        <BackLink />
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (query.isError) {
    const status = query.error instanceof ApiError ? query.error.status : undefined;
    if (status === 404) {
      return (
        <div className="flex flex-col gap-6">
          <BackLink />
          <Card>
            <CardHeader>
              <CardTitle>{t.notFound.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{t.notFound.message}</p>
            </CardContent>
          </Card>
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-6">
        <BackLink />
        <StateMessage
          variant="error"
          message={status === 403 ? t.forbidden : undefined}
          error={query.error}
          retryLabel={esCO.table.retry}
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  const pqrs = query.data.pqrs;
  const canChange = canChangePqrsStatus(active?.roles);
  const transitions = allowedPqrsTransitions(pqrs.status);
  const showActions = canChange && transitions.length > 0;
  const updated = mutation.data?.pqrs.status;

  const handleTransition = (to: PqrsStatus) => {
    if (to === "closed") {
      setCloseOpen(true);
      return;
    }
    mutation.mutate(to);
  };

  return (
    <div className="flex flex-col gap-6">
      <BackLink />
      <PageHeader title={t.title(pqrs.radicado_number)} description={t.description} />

      <Card>
        <CardHeader>
          <CardTitle>{pqrs.subject}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-sm text-muted-foreground">{t.fields.radicado}</dt>
              <dd className="font-medium">{pqrs.radicado_number}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t.fields.type}</dt>
              <dd className="font-medium">{typeLabel(pqrs.type_code)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t.fields.status}</dt>
              <dd>
                <StatusBadge tone={statusTone(pqrs.status)}>
                  {esCO.labels.pqrsStatus[pqrs.status]}
                </StatusBadge>
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t.fields.routedTo}</dt>
              <dd className="font-medium">{pqrs.routed_to}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t.fields.createdAt}</dt>
              <dd className="font-medium">{formatDate(pqrs.created_at)}</dd>
            </div>
          </dl>

          {pqrs.answer_text ? (
            <div className="flex flex-col gap-3">
              <h2 className="text-sm font-medium">{t.answerLabel}</h2>
              <p className="text-sm whitespace-pre-wrap">{pqrs.answer_text}</p>
            </div>
          ) : null}

          <div className="flex flex-col gap-3">
            <h2 className="text-sm font-medium">{t.changeStatus}</h2>
            {pqrs.status === "closed" ? (
              <p className="text-sm text-muted-foreground">{t.closedNotice}</p>
            ) : showActions ? (
              <div className="flex flex-wrap gap-2">
                {transitions.map((to) => (
                  <Button
                    key={to}
                    variant={to === "closed" ? "outline" : "default"}
                    className="min-h-11 sm:min-h-8"
                    disabled={mutation.isPending}
                    onClick={() => handleTransition(to)}
                  >
                    {to === "closed" ? t.transitionLabels.closed : t.transitionLabels.in_progress}
                  </Button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{t.noTransitions}</p>
            )}

            {mutation.isPending ? (
              <p role="status" className="text-sm text-muted-foreground">
                {t.transitionPending}
              </p>
            ) : null}
            {mutation.isSuccess && updated ? (
              <p role="status" className="text-sm text-muted-foreground">
                {t.statusUpdated(esCO.labels.pqrsStatus[updated])}
              </p>
            ) : null}
            {mutation.isError ? <StateMessage variant="error" error={mutation.error} /> : null}
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={closeOpen}
        onOpenChange={setCloseOpen}
        title={t.confirmClose.title}
        description={t.confirmClose.description}
        confirmLabel={t.confirmClose.confirm}
        cancelLabel={t.confirmClose.cancel}
        pending={mutation.isPending}
        destructive
        onConfirm={() => mutation.mutate("closed", { onSuccess: () => setCloseOpen(false) })}
      />
    </div>
  );
}
