import { StateMessage } from "@/components/app/StateMessage.tsx";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CalendarDays, MapPin } from "lucide-react";
import { FormField } from "@/components/app/FormField.tsx";
import { PqrsSuccessStatus } from "../components/PqrsSuccessStatus.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { esCO } from "@/locales/es-CO.ts";
import { statusTone } from "@/lib/status-tones.ts";
import { Button } from "@/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Skeleton } from "@/ui/skeleton";
import { residenteEs } from "@/locales/es-CO/residente.ts";
import { createResidentePqrs, fetchMyPqrs, PQRS_TYPE_CODES, visiblePqrsAnswer, type MyPqrs, type PqrsTypeCode } from "../api.ts";

const t = residenteEs.home;

/** RF-115 (#387): the resident's own radicados with the administration's answer when it exists. */
function MyPqrsList() {
  const mine = residenteEs.home.mine;
  const query = useQuery({ queryKey: ["residente", "pqrs"], queryFn: fetchMyPqrs });
  const items: MyPqrs[] = query.data ?? [];

  return (
    <Card className="rounded-xl">
      <CardHeader>
        <CardTitle>{mine.title}</CardTitle>
        <CardDescription>{mine.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {query.isPending ? (
          <Skeleton className="h-24 w-full" />
        ) : query.isError ? (
          <StateMessage variant="error" message={mine.error} error={query.error} retryLabel={mine.retry} onRetry={() => void query.refetch()} />
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{mine.empty}</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {items.map((pqrs) => {
              const answer = visiblePqrsAnswer(pqrs);
              return (
                <li key={pqrs.id} className="flex flex-col gap-2 rounded-lg border p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{pqrs.subject}</span>
                    <StatusBadge tone={statusTone(pqrs.status)}>{esCO.labels.pqrsStatus[pqrs.status]}</StatusBadge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {mine.radicado} {pqrs.radicado_number}
                  </p>
                  {answer ? (
                    <div className="flex flex-col gap-1">
                      <h3 className="text-sm font-medium">{mine.answerLabel}</h3>
                      <p className="text-sm whitespace-pre-wrap">{answer}</p>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">{mine.pendingAnswer}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export default function ResidentePage() {
  const queryClient = useQueryClient();
  const [typeCode, setTypeCode] = useState<PqrsTypeCode>("PQRS-PET");
  const [subject, setSubject] = useState("");
  const [subjectError, setSubjectError] = useState<string | undefined>();
  const [successRadicado, setSuccessRadicado] = useState<{ radicadoNumber: number | null } | null>(null);

  const mutation = useMutation({
    mutationFn: createResidentePqrs,
    onSuccess: (radicadoNumber) => {
      setSubject("");
      setSuccessRadicado({ radicadoNumber });
      void queryClient.invalidateQueries({ queryKey: ["residente", "pqrs"] });
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccessRadicado(null);
    if (subject.trim().length < 3) {
      setSubjectError(residenteEs.home.pqrs.subjectHint);
      return;
    }
    setSubjectError(undefined);
    mutation.mutate({ subject: subject.trim(), typeCode });
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle>{t.pqrs.title}</CardTitle>
            <CardDescription>{t.pqrs.description}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
              <FormField id="pqrs-type" label={t.pqrs.typeLabel}>
                {(control) => (
                  <Select value={typeCode} onValueChange={(value) => setTypeCode(value as PqrsTypeCode)}>
                    <SelectTrigger id={control.id} className="min-h-11 w-full md:min-h-9" aria-describedby={control["aria-describedby"]}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PQRS_TYPE_CODES.map((code) => (
                        <SelectItem key={code} value={code}>
                          {t.pqrs.typeOptions[code]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </FormField>

              <FormField id="pqrs-subject" label={t.pqrs.subjectLabel} hint={t.pqrs.subjectHint} error={subjectError}>
                {(control) => (
                  <Input
                    {...control}
                    value={subject}
                    onChange={(event) => setSubject(event.target.value)}
                    className="min-h-11 md:min-h-9"
                    autoComplete="off"
                  />
                )}
              </FormField>

              {successRadicado !== null ? <PqrsSuccessStatus radicadoNumber={successRadicado.radicadoNumber} /> : null}
              {mutation.isError && <StateMessage variant="error" error={mutation.error} />}

              <div>
                <SubmitButton
                  pending={mutation.isPending}
                  done={mutation.isSuccess}
                  pendingLabel={t.pqrs.submitPending}
                  doneLabel={t.pqrs.submitDone}
                  className="min-h-11 md:min-h-9"
                >
                  {t.pqrs.submit}
                </SubmitButton>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle>{t.shortcuts.title}</CardTitle>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" className="min-h-11 w-full justify-start md:min-h-9">
              <Link to="/residente/zonas">
                <MapPin aria-hidden="true" />
                {t.shortcuts.zonas}
              </Link>
            </Button>
            <Button asChild variant="outline" className="min-h-11 w-full justify-start md:min-h-9">
              <Link to="/residente/reservas">
                <CalendarDays aria-hidden="true" />
                {t.shortcuts.reservas}
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <MyPqrsList />
    </div>
  );
}
