import { useState, type ChangeEvent, type FormEvent } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, UserPlus } from "lucide-react";
import { ApiError } from "@/api/client.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { useActiveMembership } from "@/auth/session.ts";
import { DataTable, type DataColumn } from "@/components/app/DataTable";
import { PageHeader } from "@/components/app/PageHeader";
import { FormField } from "@/components/app/FormField";
import { DashboardGrid, DashboardItem } from "@/components/app/dashboard/DashboardGrid";
import { StatCard } from "@/components/app/dashboard/StatCard";
import { StateMessage } from "@/components/app/StateMessage";
import { SubmitButton } from "@/components/app/SubmitButton";
import { formatDateTime } from "@/lib/format";
import { directorioPersonasEs as t } from "@/locales/es-CO/directorio-personas.ts";
import { Alert, AlertDescription, AlertTitle } from "@/ui/alert";
import { Button } from "@/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card";
import { Input } from "@/ui/input";
import {
  createPerson,
  listPersons,
  PERSONS_PAGE_SIZE,
  personasErrorMessage,
  personasQueryKey,
  personasQueryRoot,
  type PersonView,
} from "../personas-api.ts";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EMPTY_FORM = { documentType: "", documentNumber: "", fullName: "", email: "", phone: "" };
type FormState = typeof EMPTY_FORM;
type FieldErrors = Partial<Record<keyof FormState, string>>;

function checkRequired(value: string, max: number): string | undefined {
  const trimmed = value.trim();
  if (trimmed === "") return t.form.required;
  if (trimmed.length > max) return t.form.tooLong(max);
  return undefined;
}

function checkOptional(value: string, max: number): string | undefined {
  const trimmed = value.trim();
  if (trimmed === "") return undefined;
  if (trimmed.length > max) return t.form.tooLong(max);
  return undefined;
}

function checkEmail(value: string): string | undefined {
  const trimmed = value.trim();
  if (trimmed === "") return undefined;
  if (trimmed.length > 200 || !EMAIL_PATTERN.test(trimmed)) return t.form.emailInvalid;
  return undefined;
}

function validateForm(form: FormState): FieldErrors {
  return {
    documentType: checkRequired(form.documentType, 32),
    documentNumber: checkRequired(form.documentNumber, 32),
    fullName: checkRequired(form.fullName, 200),
    email: checkEmail(form.email),
    phone: checkOptional(form.phone, 32),
  };
}

function CreatePersonForm({ onCancel }: { onCancel: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});

  const mutation = useMutation({
    mutationFn: createPerson,
    onSuccess: () => {
      setForm(EMPTY_FORM);
      setErrors({});
      void queryClient.invalidateQueries({ queryKey: personasQueryRoot });
    },
  });

  const update = (key: keyof FormState) => (event: ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
  };

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validateForm(form);
    setErrors(nextErrors);
    if (Object.values(nextErrors).some((message) => message !== undefined)) return;
    mutation.mutate({
      documentType: form.documentType.trim(),
      documentNumber: form.documentNumber.trim(),
      fullName: form.fullName.trim(),
      email: form.email.trim() || undefined,
      phone: form.phone.trim() || undefined,
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.form.title}</CardTitle>
        <CardDescription>{t.form.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="persona-document-type" label={t.form.documentType} error={errors.documentType}>
              {(control) => (
                <Input {...control} value={form.documentType} onChange={update("documentType")} autoComplete="off" />
              )}
            </FormField>
            <FormField id="persona-document-number" label={t.form.documentNumber} error={errors.documentNumber}>
              {(control) => (
                <Input {...control} value={form.documentNumber} onChange={update("documentNumber")} autoComplete="off" />
              )}
            </FormField>
            <FormField id="persona-full-name" label={t.form.fullName} error={errors.fullName}>
              {(control) => (
                <Input {...control} value={form.fullName} onChange={update("fullName")} autoComplete="off" />
              )}
            </FormField>
            <FormField id="persona-email" label={t.form.email} error={errors.email}>
              {(control) => (
                <Input {...control} type="email" value={form.email} onChange={update("email")} autoComplete="off" />
              )}
            </FormField>
            <FormField id="persona-phone" label={t.form.phone} error={errors.phone}>
              {(control) => (
                <Input {...control} type="tel" value={form.phone} onChange={update("phone")} autoComplete="off" />
              )}
            </FormField>
          </div>
          {mutation.isError && (
            <Alert variant="destructive">
              <AlertDescription>{personasErrorMessage(mutation.error)}</AlertDescription>
            </Alert>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" onClick={onCancel}>
              {t.form.cancel}
            </Button>
            <SubmitButton
              className="min-h-11 sm:min-h-9"
              pending={mutation.isPending}
              done={mutation.isSuccess}
              pendingLabel={t.form.submitting}
              doneLabel={t.form.done}
            >
              {t.form.submit}
            </SubmitButton>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function buildColumns(persons: PersonView[]): DataColumn<PersonView>[] {
  const columns: DataColumn<PersonView>[] = [
    { id: "name", header: t.table.name, cell: (person) => <span className="font-medium">{person.fullName}</span> },
  ];
  if (persons.some((person) => person.documentNumber !== undefined)) {
    columns.push({
      id: "document",
      header: t.table.document,
      cell: (person) => `${person.documentType ?? ""} ${person.documentNumber ?? ""}`.trim() || "—",
    });
  }
  if (persons.some((person) => person.email !== undefined)) {
    columns.push({ id: "email", header: t.table.email, cell: (person) => person.email || "—" });
    columns.push({ id: "phone", header: t.table.phone, cell: (person) => person.phone || "—" });
  }
  if (persons.some((person) => person.createdAt !== undefined)) {
    columns.push({
      id: "createdAt",
      header: t.table.createdAt,
      cell: (person) => (person.createdAt ? formatDateTime(person.createdAt) : "—"),
    });
  }
  return columns;
}

export function PersonasPage() {
  const copropertyId = useActiveCopropertyId();
  const { active } = useActiveMembership();
  const canCreate = active?.roles.includes("admin_ph") ?? false;
  const [offset, setOffset] = useState(0);
  const [formOpen, setFormOpen] = useState(false);

  const query = useQuery({
    queryKey: personasQueryKey(copropertyId ?? "", offset),
    queryFn: () => listPersons({ limit: PERSONS_PAGE_SIZE, offset }),
    enabled: copropertyId !== null,
    placeholderData: keepPreviousData,
  });

  const forbidden = query.error instanceof ApiError && query.error.status === 403;
  const notAvailable = query.error instanceof ApiError && query.error.status === 501;
  const blocked = forbidden || notAvailable;

  const persons = query.data ?? [];
  const loading = query.isPending;
  const hasContact = persons.some((person) => person.email !== undefined);
  const withEmail = persons.filter((person) => person.email).length;
  const withPhone = persons.filter((person) => person.phone).length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
          canCreate && !blocked ? (
            <Button className="min-h-11 sm:min-h-9" onClick={() => setFormOpen((open) => !open)}>
              <UserPlus aria-hidden="true" />
              {t.newPerson}
            </Button>
          ) : undefined
        }
      />

      {notAvailable && (
        <Alert>
          <AlertTitle>{t.states.notAvailableTitle}</AlertTitle>
          <AlertDescription>{t.states.notAvailable}</AlertDescription>
        </Alert>
      )}
      {forbidden && <StateMessage variant="error" message={t.states.forbidden} />}

      {!blocked && (
        <>
          <DashboardGrid>
            <DashboardItem span={4}>
              <StatCard
                label={t.kpi.onPage}
                value={String(persons.length)}
                hint={t.kpi.onPageHint}
                loading={loading}
              />
            </DashboardItem>
            {hasContact && (
              <DashboardItem span={4}>
                <StatCard label={t.kpi.withEmail} value={String(withEmail)} loading={loading} />
              </DashboardItem>
            )}
            {hasContact && (
              <DashboardItem span={4}>
                <StatCard label={t.kpi.withPhone} value={String(withPhone)} loading={loading} />
              </DashboardItem>
            )}
          </DashboardGrid>

          {canCreate && formOpen && <CreatePersonForm onCancel={() => setFormOpen(false)} />}

          <DataTable<PersonView>
            title={t.table.title}
            description={t.table.description}
            caption={t.table.caption}
            columns={buildColumns(persons)}
            rows={query.data}
            getRowId={(person) => person.id}
            getSearchText={(person) => [person.fullName, person.documentNumber, person.email].filter(Boolean).join(" ")}
            isLoading={loading}
            isError={query.isError}
            onRetry={() => void query.refetch()}
            emptyMessage={t.table.empty}
          />

          <nav aria-label={t.pagination.label} className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground tabular-nums">
              {persons.length > 0 ? t.pagination.range(offset + 1, offset + persons.length) : null}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="min-h-11 sm:min-h-9"
                disabled={offset === 0 || query.isPlaceholderData}
                onClick={() => setOffset(Math.max(0, offset - PERSONS_PAGE_SIZE))}
              >
                <ChevronLeft aria-hidden="true" />
                {t.pagination.previous}
              </Button>
              <Button
                variant="outline"
                className="min-h-11 sm:min-h-9"
                disabled={persons.length < PERSONS_PAGE_SIZE || query.isPlaceholderData}
                onClick={() => setOffset(offset + PERSONS_PAGE_SIZE)}
              >
                {t.pagination.next}
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          </nav>
        </>
      )}
    </div>
  );
}
