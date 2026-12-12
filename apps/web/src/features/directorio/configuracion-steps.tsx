import { Link } from "react-router-dom";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { StateMessage } from "@/components/app/StateMessage";
import type { CoefficientCurrent, Unit } from "@/features/directorio/unidades-api";
import type { ConfigurationValidation, SpaceNode, TypologyId } from "@/features/directorio/configuracion-api";
import { directorioConfiguracionEs } from "@/locales/es-CO/directorio-configuracion";
import { directorioUnidadesEs } from "@/locales/es-CO/directorio-unidades";
import { esCO } from "@/locales/es-CO";

const t = directorioConfiguracionEs;
const TOLERANCE = 0.0001;

export type StepStatus = "ok" | "fail" | "pending";

/** Coefficient sum check per D-M67-5: 100 with a ±0.0001 tolerance. Exact-equality is enforced at publish time by the API. */
export function coefficientSumStatus(sum: string | undefined): { value: number; ok: boolean } | null {
  if (sum === undefined) return null;
  const value = Number(sum);
  if (!Number.isFinite(value)) return null;
  return { value, ok: Math.abs(value - 100) <= TOLERANCE };
}

function Section({ heading, hint, children }: { heading: string; hint: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <div className="space-y-1">
        <h2 className="text-base font-medium">{heading}</h2>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      {children}
    </section>
  );
}

export function UnitsStep({ units, isPending }: { units: Unit[] | undefined; isPending: boolean }) {
  const counts = new Map<string, number>();
  for (const unit of units ?? []) counts.set(unit.unitType, (counts.get(unit.unitType) ?? 0) + 1);
  return (
    <Section heading={t.units.heading} hint={t.units.hint}>
      {isPending && <StateMessage variant="empty" message={esCO.common.loading} />}
      {!isPending && (units?.length ?? 0) === 0 && <StateMessage variant="empty" message={t.units.empty} />}
      {(units?.length ?? 0) > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2">
          {[...counts.entries()].map(([type, n]) => (
            <li key={type} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
              <span>{directorioUnidadesEs.unidades.types[type as keyof typeof directorioUnidadesEs.unidades.types] ?? type}</span>
              <span className="font-medium">{n}</span>
            </li>
          ))}
          <li className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2 text-sm">
            <span>{t.units.total}</span>
            <span className="font-medium">{units?.length ?? 0}</span>
          </li>
        </ul>
      )}
      <p className="text-xs text-muted-foreground">{t.units.nodeNote}</p>
      <div>
        <Button variant="outline" asChild>
          <Link to="/directorio/unidades">{t.units.manage}</Link>
        </Button>
      </div>
    </Section>
  );
}

export function CoefficientsStep({ current, isPending }: { current: CoefficientCurrent | null | undefined; isPending: boolean }) {
  const status = coefficientSumStatus(current?.sum);
  return (
    <Section heading={t.coefficients.heading} hint={t.coefficients.hint}>
      {isPending && <StateMessage variant="empty" message={esCO.common.loading} />}
      {!isPending && !status && <StateMessage variant="empty" message={t.coefficients.none} />}
      {status && (
        <div className="flex items-center gap-3 text-sm">
          <span>{t.coefficients.sum}:</span>
          <span className="font-medium tabular-nums">{current?.sum} %</span>
          <Badge variant={status.ok ? "default" : "destructive"}>{status.ok ? t.validation.ok : t.validation.fail}</Badge>
          <span className="text-muted-foreground">{status.ok ? t.coefficients.ok : t.coefficients.off}</span>
        </div>
      )}
      <div>
        <Button variant="outline" asChild>
          <Link to="/directorio/coeficientes">{t.coefficients.manage}</Link>
        </Button>
      </div>
    </Section>
  );
}

export function SectorsStep({ nodes }: { nodes: SpaceNode[] }) {
  const sectors = nodes.filter((n) => ["sector", "agrupacion", "etapa"].includes(n.kind));
  return (
    <Section heading={t.sectors.heading} hint={t.sectors.hint}>
      {sectors.length === 0 ? (
        <StateMessage variant="empty" message={t.sectors.empty} />
      ) : (
        <ul className="flex flex-col gap-2">
          {sectors.map((node) => (
            <li key={node.id} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
              <span>{node.name}</span>
              <span className="text-muted-foreground">{t.tree.kinds[node.kind] ?? node.kind}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

export function ModulesStep({ typology }: { typology: TypologyId }) {
  const modules = t.modules.list[typology] ?? [];
  return (
    <Section heading={t.modules.heading} hint={t.modules.hint}>
      <ul className="flex flex-wrap gap-2">
        {modules.map((name) => (
          <li key={name}>
            <Badge variant="secondary">{name}</Badge>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function ValidationStep({
  nodes,
  units,
  coefficients,
  validation,
}: {
  nodes: SpaceNode[];
  units: Unit[] | undefined;
  coefficients: CoefficientCurrent | null | undefined;
  validation: ConfigurationValidation | undefined;
}) {
  const sum = coefficientSumStatus(coefficients?.sum);
  // unitNodes and sectorRepresentatives come from the server. Any status the API does not resolve to ok/fail
  // (including pending_migration and a response that has not arrived yet) is shown as pending.
  const fromApi = (status: string | undefined): StepStatus => (status === "ok" || status === "fail" ? status : "pending");
  const rows: { label: string; status: StepStatus }[] = [
    { label: t.validation.checks.tree, status: nodes.length > 0 ? "ok" : "fail" },
    { label: t.validation.checks.units, status: (units?.length ?? 0) > 0 ? "ok" : "fail" },
    { label: t.validation.checks.coefficients, status: sum ? (sum.ok ? "ok" : "fail") : "fail" },
    { label: t.validation.checks.unitNodes, status: fromApi(validation?.unitNodes.status) },
    { label: t.validation.checks.sectorRepresentatives, status: fromApi(validation?.sectorRepresentatives.status) },
  ];
  const labelOf: Record<StepStatus, string> = { ok: t.validation.ok, fail: t.validation.fail, pending: t.validation.pending };
  return (
    <Section heading={t.validation.heading} hint={t.validation.hint}>
      <ul className="flex flex-col gap-2">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
            <span>{row.label}</span>
            <Badge variant={row.status === "fail" ? "destructive" : row.status === "ok" ? "default" : "outline"}>
              {labelOf[row.status]}
            </Badge>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function PublishStep() {
  return (
    <Section heading={t.publish.heading} hint={t.publish.hint}>
      <div>
        <Button disabled>{t.publish.action}</Button>
      </div>
      <p className="text-sm text-muted-foreground">{t.publish.blocked}</p>
    </Section>
  );
}
