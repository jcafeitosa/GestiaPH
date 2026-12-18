import { useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/api/client.ts";
import { useActiveMembership } from "@/auth/session.ts";
import { canWriteUnits } from "../unit-write.ts";
import { FormField } from "@/components/app/FormField";
import { PageHeader } from "@/components/app/PageHeader";
import { StateMessage } from "@/components/app/StateMessage";
import { SubmitButton } from "@/components/app/SubmitButton";
import { directorioPersonasEs as t } from "@/locales/es-CO/directorio-personas.ts";
import { Alert, AlertDescription, AlertTitle } from "@/ui/alert";
import { Card, CardContent, CardDescription, CardHeader } from "@/ui/card";
import { Input } from "@/ui/input";
import { Skeleton } from "@/ui/skeleton";
import { importRowErrors, importUnitsFile, isXlsxFile, MAX_IMPORT_BYTES, personasErrorMessage } from "../personas-api.ts";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table";

const IMPORT_ERROR_OVERRIDES = {
  import_rows_invalid: t.importar.rowsInvalid,
  payload_too_large: t.importar.tooLarge,
  validation_failed: t.importar.invalidFile,
};

export function ImportarPage() {
  const queryClient = useQueryClient();
  const { active, isPending } = useActiveMembership();
  // Import writes units: admin_ph and director, as the API allows (CEO decision 2026-12-10).
  const canImport = canWriteUnits(active?.roles ?? []);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: importUnitsFile,
    onSuccess: () => {
      // Units share the directorio namespace; refresh whatever lists them.
      void queryClient.invalidateQueries({ queryKey: ["directorio"] });
    },
  });

  if (isPending) return <Skeleton className="h-64 w-full" />;

  if (!canImport) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t.importar.title} description={t.importar.description} />
        <StateMessage variant="error" message={t.states.forbidden} />
      </div>
    );
  }

  const notAvailable = mutation.error instanceof ApiError && mutation.error.status === 501;
  const rowErrors = importRowErrors(mutation.error);

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    setFile(event.target.files?.[0] ?? null);
    setFileError(null);
    mutation.reset();
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      setFileError(t.importar.selectFile);
      return;
    }
    if (!file.name.toLowerCase().endsWith(".csv") && !isXlsxFile(file)) {
      setFileError(t.importar.notSupported);
      return;
    }
    if (file.size > MAX_IMPORT_BYTES) {
      setFileError(t.importar.tooLarge);
      return;
    }
    mutation.mutate(file);
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.importar.title} description={t.importar.description} />

      <Card>
        <CardHeader>
          <CardDescription>{t.importar.columnsHint}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
            <FormField id="importar-csv" label={t.importar.fileLabel} hint={t.importar.fileHint} error={fileError ?? undefined}>
              {(control) => (
                <Input {...control} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={onFileChange} className="min-h-11 sm:min-h-9" />
              )}
            </FormField>

            {mutation.isSuccess && (
              <Alert role="status">
                <AlertTitle>{t.importar.done}</AlertTitle>
                <AlertDescription>
                  <p>{t.importar.inserted(mutation.data.inserted)}</p>
                  <p>{t.importar.summary(mutation.data)}</p>
                  {mutation.data.coefficientVersionId !== null && <p>{t.importar.draftCreated}</p>}
                </AlertDescription>
              </Alert>
            )}
            {notAvailable && (
              <Alert>
                <AlertTitle>{t.states.notAvailableTitle}</AlertTitle>
                <AlertDescription>{t.states.notAvailable}</AlertDescription>
              </Alert>
            )}
            {mutation.isError && !notAvailable && (
              <Alert variant="destructive">
                <AlertDescription>{personasErrorMessage(mutation.error, IMPORT_ERROR_OVERRIDES)}</AlertDescription>
              </Alert>
            )}
            {rowErrors.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-medium">{t.importar.rowsTitle}</p>
                <div className="overflow-x-auto rounded-md border">
                  <Table>
                    <TableCaption className="sr-only">{t.importar.rowsDescription}</TableCaption>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t.importar.rowColumn}</TableHead>
                        <TableHead>{t.importar.fieldColumn}</TableHead>
                        <TableHead>{t.importar.messageColumn}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rowErrors.map((item, index) => (
                        <TableRow key={`${item.row}-${item.field}-${index}`}>
                          <TableCell>{item.row}</TableCell>
                          <TableCell>{item.field}</TableCell>
                          <TableCell className="whitespace-normal">{item.message}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <SubmitButton
                className="min-h-11 sm:min-h-9"
                disabled={!file}
                pending={mutation.isPending}
                done={mutation.isSuccess}
                pendingLabel={t.importar.submitting}
                doneLabel={t.importar.done}
              >
                {t.importar.submit}
              </SubmitButton>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
