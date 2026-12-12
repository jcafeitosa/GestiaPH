import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import type { Tone } from "@/lib/status-tones.ts";
import { cn } from "@/lib/utils.ts";
import { agentesEs } from "@/locales/es-CO/agentes.ts";
import { buttonVariants } from "@/ui/button.tsx";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import { agentesApi } from "../api.ts";
import { detailState, showExampleDataNotice } from "../view-model.ts";
import type { AgentStatus } from "../types.ts";

const t = agentesEs;
const dateFormat = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short" });

const statusTone: Record<AgentStatus, Tone> = {
  activo: "success",
  pausado: "warning",
  archivado: "neutral",
};

function BackLink() {
  return (
    <Link
      to="/agentes"
      className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "min-h-11 self-start sm:min-h-8")}
    >
      {t.detail.back}
    </Link>
  );
}

export default function AgentDetailPage() {
  const { agentId = "" } = useParams();
  const query = useQuery({
    queryKey: ["agentes", "detail", agentId],
    queryFn: () => agentesApi.getAgent(agentId),
  });

  const state = detailState(query);

  if (state === "loading") {
    return (
      <div className="flex flex-col gap-6">
        <BackLink />
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="flex flex-col gap-6">
        <BackLink />
        <StateMessage
          variant="error"
          message={t.loadError}
          retryLabel={t.retry}
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  const agent = query.data;

  if (state === "not-found" || !agent) {
    return (
      <div className="flex flex-col gap-6">
        <BackLink />
        <Card>
          <CardHeader>
            <CardTitle>{t.detail.notFoundTitle}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{t.detail.notFoundMessage}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <BackLink />
      {showExampleDataNotice() && (
        <Alert>
          <AlertDescription>{t.mockNotice}</AlertDescription>
        </Alert>
      )}
      <PageHeader title={agent.name} description={agent.description} />

      <Card>
        <CardHeader>
          <CardTitle>{t.detail.title}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-sm text-muted-foreground">{t.detail.origin}</dt>
              <dd className="font-medium">{t.origins[agent.origin]}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t.detail.cargo}</dt>
              <dd className="font-medium">{agent.cargo}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t.detail.supervisor}</dt>
              <dd className="font-medium">{agent.supervisor}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t.detail.status}</dt>
              <dd>
                <StatusBadge tone={statusTone[agent.status]}>{t.statuses[agent.status]}</StatusBadge>
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t.detail.updated}</dt>
              <dd className="font-medium">{dateFormat.format(new Date(agent.updatedAt))}</dd>
            </div>
          </dl>

          <section aria-labelledby="agent-scopes-title" className="grid gap-2">
            <h2 id="agent-scopes-title" className="text-sm font-medium">
              {t.detail.scopes}
            </h2>
            {agent.scopes.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t.detail.noScopes}</p>
            ) : (
              <ul className="list-disc pl-5 text-sm">
                {agent.scopes.map((scope) => (
                  <li key={scope}>{scope}</li>
                ))}
              </ul>
            )}
          </section>
        </CardContent>
      </Card>
    </div>
  );
}
