import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useActiveCopropertyId } from "@/auth/active-coproperty";
import { PageHeader } from "@/components/app/PageHeader";
import { StateMessage } from "@/components/app/StateMessage";
import {
  CoefficientsStep,
  ModulesStep,
  PublishStep,
  SectorsStep,
  UnitsStep,
  ValidationStep,
} from "@/features/directorio/configuracion-steps";
import { fetchAllUnits, fetchCurrentCoefficients, unitsQueryKey } from "@/features/directorio/unidades-api";
import {
  applySpaceTemplate,
  fetchSpaceNodes,
  spaceNodeErrorMessage,
  spaceNodesQueryKey,
  configurationValidationQueryKey,
  fetchConfigurationValidation,
  type TemplateInput,
  type TypologyId,
} from "@/features/directorio/configuracion-api";
import { directorioConfiguracionEs } from "@/locales/es-CO/directorio-configuracion";
import { Button } from "@/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card";
import { Input } from "@/ui/input";
import { Progress } from "@/ui/progress";

const t = directorioConfiguracionEs;

type StepId = "typology" | "tree" | "units" | "coefficients" | "sectors" | "modules" | "validation" | "publish";

const STEPS: { id: StepId; label: string }[] = [
  { id: "typology", label: t.steps.typology },
  { id: "tree", label: t.steps.tree },
  { id: "units", label: t.steps.units },
  { id: "coefficients", label: t.steps.coefficients },
  { id: "sectors", label: t.steps.sectors },
  { id: "modules", label: t.steps.modules },
  { id: "validation", label: t.steps.validation },
  { id: "publish", label: t.steps.publish },
];

const TYPOLOGIES: { id: TypologyId; label: string; description: string }[] = [
  { id: "T1", label: t.typology.T1.label, description: t.typology.T1.description },
  { id: "T2", label: t.typology.T2.label, description: t.typology.T2.description },
  { id: "T3", label: t.typology.T3.label, description: t.typology.T3.description },
];

const kindLabel = (kind: string) => t.tree.kinds[kind] ?? kind;

export function ConfiguracionPage() {
  const copropertyId = useActiveCopropertyId();
  const queryClient = useQueryClient();
  const [stepIndex, setStepIndex] = useState(0);
  const [typology, setTypology] = useState<TypologyId>("T1");
  const [floors, setFloors] = useState("");
  const [towers, setTowers] = useState("");
  const [blocks, setBlocks] = useState("");
  const [paramError, setParamError] = useState(false);

  const nodesQuery = useQuery({
    queryKey: spaceNodesQueryKey(copropertyId ?? ""),
    queryFn: fetchSpaceNodes,
    enabled: Boolean(copropertyId),
  });
  const nodes = nodesQuery.data ?? [];

  const unitsQuery = useQuery({
    queryKey: unitsQueryKey(copropertyId),
    queryFn: fetchAllUnits,
    enabled: Boolean(copropertyId),
  });
  const coefficientsQuery = useQuery({
    queryKey: ["coefficients-current", copropertyId ?? ""],
    queryFn: fetchCurrentCoefficients,
    enabled: Boolean(copropertyId),
  });
  const validationQuery = useQuery({
    queryKey: configurationValidationQueryKey(copropertyId ?? ""),
    queryFn: fetchConfigurationValidation,
    enabled: Boolean(copropertyId),
  });

  const applyMutation = useMutation({
    mutationFn: (input: TemplateInput) => applySpaceTemplate(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: spaceNodesQueryKey(copropertyId ?? "") });
      void queryClient.invalidateQueries({ queryKey: configurationValidationQueryKey(copropertyId ?? "") });
    },
  });

  const step = STEPS[stepIndex] ?? STEPS[0]!;
  const progress = Math.round((stepIndex / (STEPS.length - 1)) * 100);

  function buildTemplate(): TemplateInput | null {
    const parse = (raw: string) => {
      const n = Number(raw);
      return Number.isInteger(n) && n >= 1 && n <= 60 ? n : null;
    };
    if (typology === "T1") {
      const f = parse(floors);
      return f === null ? null : { typology, floors: f };
    }
    if (typology === "T2") {
      const tw = parse(towers);
      const f = parse(floors);
      return tw === null || f === null ? null : { typology, towers: tw, floors: f };
    }
    const b = parse(blocks);
    return b === null ? null : { typology, blocks: b };
  }

  function handleApply() {
    const input = buildTemplate();
    if (!input) {
      setParamError(true);
      return;
    }
    setParamError(false);
    applyMutation.mutate(input);
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-sm">{t.section}</CardTitle>
            <Progress value={progress} aria-label={step.label} />
          </CardHeader>
          <CardContent>
            <ol className="flex flex-col gap-1">
              {STEPS.map((s, i) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setStepIndex(i)}
                    aria-current={i === stepIndex ? "step" : undefined}
                    className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm ${
                      i === stepIndex ? "bg-accent font-medium" : "text-muted-foreground hover:bg-accent/50"
                    }`}
                  >
                    <span>
                      {i + 1}. {s.label}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{step.label}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            {step.id === "typology" && (
              <fieldset className="flex flex-col gap-4">
                <legend className="mb-2 text-sm font-medium">{t.typology.heading}</legend>
                <p className="text-sm text-muted-foreground">{t.typology.hint}</p>
                <div className="grid gap-3 md:grid-cols-3">
                  {TYPOLOGIES.map((option) => (
                    <label
                      key={option.id}
                      className={`flex cursor-pointer flex-col gap-1 rounded-lg border p-4 ${
                        typology === option.id ? "border-primary bg-accent/40" : "hover:bg-accent/30"
                      }`}
                    >
                      <input
                        type="radio"
                        name="typology"
                        value={option.id}
                        checked={typology === option.id}
                        onChange={() => setTypology(option.id)}
                        className="sr-only"
                      />
                      <span className="font-medium">{option.label}</span>
                      <span className="text-sm text-muted-foreground">{option.description}</span>
                    </label>
                  ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {typology === "T1" && (
                    <Input aria-label={t.typology.floors} inputMode="numeric" value={floors} onChange={(e) => setFloors(e.target.value)} />
                  )}
                  {typology === "T2" && (
                    <>
                      <Input aria-label={t.typology.towers} inputMode="numeric" value={towers} onChange={(e) => setTowers(e.target.value)} />
                      <Input aria-label={t.typology.floors} inputMode="numeric" value={floors} onChange={(e) => setFloors(e.target.value)} />
                    </>
                  )}
                  {typology === "T3" && (
                    <Input aria-label={t.typology.blocks} inputMode="numeric" value={blocks} onChange={(e) => setBlocks(e.target.value)} />
                  )}
                </div>
                {paramError && <p className="text-sm text-destructive">{t.errors.invalidParams}</p>}
              </fieldset>
            )}

            {step.id === "tree" && (
              <div className="flex flex-col gap-4">
                <p className="text-sm text-muted-foreground">{t.tree.hint}</p>
                <div>
                  <Button onClick={handleApply} disabled={applyMutation.isPending || !copropertyId}>
                    {t.tree.apply}
                  </Button>
                </div>
                {applyMutation.isError && (
                  <p role="alert" className="text-sm text-destructive">
                    {spaceNodeErrorMessage(applyMutation.error, t.errors.apply)}
                  </p>
                )}
                {nodesQuery.isError && <StateMessage variant="error" message={t.errors.load} />}
                {!nodesQuery.isError && nodes.length === 0 && !nodesQuery.isPending && (
                  <StateMessage variant="empty" message={t.tree.empty} />
                )}
                {nodes.length > 0 && (
                  <>
                    <p className="text-sm text-muted-foreground">{t.tree.count(nodes.length)}</p>
                    <div className="overflow-x-auto rounded-md border">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/50 text-left">
                          <tr>
                            <th className="px-3 py-2 font-medium">{t.tree.columns.code}</th>
                            <th className="px-3 py-2 font-medium">{t.tree.columns.name}</th>
                            <th className="px-3 py-2 font-medium">{t.tree.columns.kind}</th>
                            <th className="px-3 py-2 font-medium">{t.tree.columns.depth}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {nodes.map((node) => (
                            <tr key={node.id} className="border-t">
                              <td className="px-3 py-2">{node.code}</td>
                              <td className="px-3 py-2" style={{ paddingLeft: `${node.depth * 12}px` }}>
                                {node.name}
                              </td>
                              <td className="px-3 py-2">{kindLabel(node.kind)}</td>
                              <td className="px-3 py-2">{node.depth}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            )}

            {step.id === "units" && <UnitsStep units={unitsQuery.data} isPending={unitsQuery.isPending} />}
            {step.id === "coefficients" && (
              <CoefficientsStep current={coefficientsQuery.data} isPending={coefficientsQuery.isPending} />
            )}
            {step.id === "sectors" && <SectorsStep nodes={nodes} />}
            {step.id === "modules" && <ModulesStep typology={typology} />}
            {step.id === "validation" && (
              <ValidationStep
                nodes={nodes}
                units={unitsQuery.data}
                coefficients={coefficientsQuery.data}
                validation={validationQuery.data}
              />
            )}
            {step.id === "publish" && <PublishStep />}

            <div className="flex justify-between gap-2 border-t pt-4">
              <Button variant="outline" onClick={() => setStepIndex((i) => Math.max(0, i - 1))} disabled={stepIndex === 0}>
                {t.actions.back}
              </Button>
              <Button
                onClick={() => setStepIndex((i) => Math.min(STEPS.length - 1, i + 1))}
                disabled={stepIndex === STEPS.length - 1 || (step.id === "tree" && nodes.length === 0)}
              >
                {t.actions.next}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
