import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { StatCard } from "@/components/app/dashboard/StatCard.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { useActiveMembership } from "@/auth/session.ts";
import { formatDateTime } from "@/lib/format.ts";
import { patrimonioEs } from "@/locales/es-CO/patrimonio.ts";
import { Badge } from "@/ui/badge.tsx";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import { useSummaryReport } from "../api.ts";
import { AssetStatusBadge } from "../components/AssetStatusBadge.tsx";
import { formatMinor } from "../format.ts";
import { ASSET_STATUSES, can, type AssetStatus } from "../rules.ts";

const t = patrimonioEs;
const r = patrimonioEs.report;

export default function PatrimonioReportePage() {
  const { active, isPending, isError } = useActiveMembership();
  const roles = active?.roles ?? [];
  const allowed = can(roles, "report");
  const report = useSummaryReport(allowed);

  if (isPending) return <Skeleton className="h-64 w-full" />;
  if (isError || active === null || !allowed) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={r.title} description={r.description} />
        <StateMessage variant="error" message={isError ? t.loadError : t.forbidden} />
      </div>
    );
  }

  const data = report.data;
  const total = data ? ASSET_STATUSES.reduce((sum, s) => sum + data.byStatus[s], 0) : 0;

  return (
    <div className="flex flex-col gap-6">
      <Link to="/patrimonio" className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft aria-hidden className="size-4" />
        {t.detail.back}
      </Link>
      <PageHeader
        title={r.title}
        description={data ? `${r.description} ${r.generated(formatDateTime(data.generatedAt))}` : r.description}
      />

      {report.isPending && <Skeleton className="h-40 w-full" />}
      {report.isError && <StateMessage variant="error" message={t.loadError} retryLabel={t.retry} onRetry={() => report.refetch()} />}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label={t.kpi.total} value={String(total)} />
            <StatCard label={t.kpi.operational} value={String(data.byStatus.operational)} />
            <StatCard label={t.kpi.inMaintenance} value={String(data.byStatus.in_maintenance)} />
            <StatCard label={t.kpi.outOfService} value={String(data.outOfServiceCount)} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{r.byStatus}</CardTitle>
              </CardHeader>
              <CardContent>
                <table className="w-full text-sm">
                  <tbody>
                    {ASSET_STATUSES.map((s: AssetStatus) => (
                      <tr key={s} className="border-b border-border last:border-0">
                        <td className="py-2">
                          <AssetStatusBadge status={s} />
                        </td>
                        <td className="py-2 text-right tabular-nums">{data.byStatus[s]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">{r.byCategory}</CardTitle>
              </CardHeader>
              <CardContent>
                <table className="w-full text-sm">
                  <tbody>
                    {Object.entries(data.byCategory).map(([category, n]) => (
                      <tr key={category} className="border-b border-border last:border-0">
                        <td className="py-2">{t.categories[category as keyof typeof t.categories] ?? category}</td>
                        <td className="py-2 text-right tabular-nums">{n}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{r.valueByCurrency}</CardTitle>
              <CardDescription>{t.value.hint}</CardDescription>
            </CardHeader>
            <CardContent>
              {data.valueReferential.length === 0 ? (
                <p className="text-sm text-muted-foreground">{r.valueEmpty}</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-muted-foreground">
                      <th className="py-2 font-medium">{r.currency}</th>
                      <th className="py-2 text-right font-medium">{r.count}</th>
                      <th className="py-2 text-right font-medium">{r.total}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.valueReferential.map((row) => (
                      <tr key={row.currencyCode} className="border-t border-border">
                        <td className="py-2">
                          {row.currencyCode} <Badge variant="outline">{t.value.badge}</Badge>
                        </td>
                        <td className="py-2 text-right tabular-nums">{row.assetCount}</td>
                        <td className="py-2 text-right tabular-nums">{formatMinor(row.totalValueRefMinor)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <p className="mt-3 text-xs text-muted-foreground">{r.csvHint}</p>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
