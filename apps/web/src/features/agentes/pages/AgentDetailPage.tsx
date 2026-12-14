import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ApiError, shouldRetryQuery } from "@/api/client.ts";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import type { Tone } from "@/lib/status-tones.ts";
import { cn } from "@/lib/utils.ts";
import { agentesEs } from "@/locales/es-CO/agentes.ts";
import { buttonVariants } from "@/ui/button.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import { agentesApi } from "../api.ts";
import { detailState } from "../view-model.ts";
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
    retry: shouldRetryQuery,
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
    const forbidden = query.error instanceof ApiError && query.error.status === 403;
    return (
      <div className="flex flex-col gap-6">
        <BackLink />
        <StateMessage
          variant="error"
          message={forbidden ? t.forbidden : t.loadError}
          retryLabel={forbidden ? undefined : t.retry}
          onRetry={forbidden ? undefined : () => void query.refetch()}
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
      <PageHeader title={t.detail.title} description={agent.id} />

      <Card>
        <CardHeader>
          <CardTitle>{t.detail.title}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-sm text-muted-foreground">{t.detail.status}</dt>
              <dd>
                <StatusBadge tone={statusTone[agent.status]}>{t.statuses[agent.status]}</StatusBadge>
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t.detail.created}</dt>
              <dd className="font-medium">{dateFormat.format(new Date(agent.createdAt))}</dd>
            </div>
          </dl>

          <section aria-labelledby="agent-modules-title" className="grid gap-2">
            <h2 id="agent-modules-title" className="text-sm font-medium">
              {t.detail.modules}
            </h2>
            {agent.modules.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t.detail.noModules}</p>
            ) : (
              <ul className="list-disc pl-5 text-sm">
                {agent.modules.map((module) => (
                  <li key={module}>{module}</li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="agent-tools-title" className="grid gap-2">
            <h2 id="agent-tools-title" className="text-sm font-medium">
              {t.detail.tools}
            </h2>
            {agent.tools.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t.detail.noTools}</p>
            ) : (
              <ul className="list-disc pl-5 text-sm">
                {agent.tools.map((tool) => (
                  <li key={tool}>{tool}</li>
                ))}
              </ul>
            )}
          </section>
        </CardContent>
      </Card>
    </div>
  );
}
