import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Phone } from "lucide-react";
import { ApiError } from "@/api/client";
import { useActiveMembership } from "@/auth/session";
import { DataTable, type DataColumn } from "@/components/app/DataTable";
import { PageHeader } from "@/components/app/PageHeader";
import { StateMessage } from "@/components/app/StateMessage";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { Label } from "@/ui/label";
import { NativeSelect } from "@/ui/native-select";
import { plantonEs } from "@/locales/es-CO/planton";
import {
  createOncallContact,
  deleteOncallContact,
  fetchOncallContacts,
  type OncallContact,
  type OncallInput,
  updateOncallContact,
} from "@/features/administracion/planton-api";

const t = plantonEs;
const PHONE_RE = /^\+?[0-9 ()-]{5,40}$/;
const ORDERS = Array.from({ length: 10 }, (_, i) => i + 1);

type FormState = { fullName: string; phone: string; schedule: string; escalationOrder: number };
const EMPTY: FormState = { fullName: "", phone: "", schedule: "", escalationOrder: 1 };

function isValid(f: FormState): boolean {
  const name = f.fullName.trim();
  const schedule = f.schedule.trim();
  return (
    name.length > 0 && name.length <= 200 &&
    schedule.length > 0 && schedule.length <= 200 &&
    PHONE_RE.test(f.phone.trim())
  );
}

export default function PlantonPage() {
  const qc = useQueryClient();
  const { active } = useActiveMembership();
  const canWrite = active?.roles.includes("admin_ph") ?? false;
  const [form, setForm] = useState<FormState>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const contacts = useQuery({ queryKey: ["oncallContacts"], queryFn: fetchOncallContacts });
  const refresh = () => qc.invalidateQueries({ queryKey: ["oncallContacts"] });

  const save = useMutation({
    mutationFn: (input: OncallInput) =>
      editingId ? updateOncallContact(editingId, input) : createOncallContact(input),
    onSuccess: () => {
      setMessage({ kind: "ok", text: t.saved });
      setForm(EMPTY);
      setEditingId(null);
      void refresh();
    },
    onError: (err) => {
      const orderTaken = err instanceof ApiError && err.code === "oncall_order_taken";
      setMessage({ kind: "error", text: orderTaken ? t.orderTaken : t.saveError });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteOncallContact(id),
    onSuccess: () => {
      setMessage({ kind: "ok", text: t.removed });
      void refresh();
    },
    onError: () => setMessage({ kind: "error", text: t.removeError }),
  });

  function startEdit(c: OncallContact) {
    setEditingId(c.id);
    setForm({ fullName: c.fullName, phone: c.phone, schedule: c.schedule, escalationOrder: c.escalationOrder });
    setMessage(null);
  }

  const baseColumns: DataColumn<OncallContact>[] = [
    { id: "order", header: t.columns.order, cell: (r) => r.escalationOrder, sortValue: (r) => r.escalationOrder },
    { id: "name", header: t.columns.name, cell: (r) => r.fullName, sortValue: (r) => r.fullName },
    { id: "phone", header: t.columns.phone, cell: (r) => r.phone },
    { id: "schedule", header: t.columns.schedule, cell: (r) => r.schedule },
  ];
  const actionColumn: DataColumn<OncallContact> = {
    id: "actions",
    header: t.columns.actions,
    cell: (r) => (
      <div className="flex gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={() => startEdit(r)}>
          {t.edit}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => remove.mutate(r.id)}>
          {t.remove}
        </Button>
      </div>
    ),
  };
  const columns = canWrite ? [...baseColumns, actionColumn] : baseColumns;

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />

      {contacts.isError && <StateMessage variant="error" message={t.loadError} />}
      {contacts.isPending && <p role="status">{t.loading}</p>}
      {contacts.data && (
        <DataTable
          caption={t.caption}
          columns={columns}
          rows={contacts.data}
          getRowId={(row) => row.id}
          emptyMessage={t.empty}
        />
      )}

      {!canWrite && <p className="text-sm text-muted-foreground">{t.readOnlyNote}</p>}

      {canWrite && <section aria-labelledby="planton-form-title" className="flex max-w-xl flex-col gap-4">
        <h2 id="planton-form-title" className="text-lg font-semibold">
          {editingId ? t.formEdit : t.formNew}
        </h2>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!isValid(form)) return;
            save.mutate({
              fullName: form.fullName.trim(),
              phone: form.phone.trim(),
              schedule: form.schedule.trim(),
              escalationOrder: form.escalationOrder,
            });
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="planton-name">{t.fields.name}</Label>
            <Input id="planton-name" value={form.fullName} maxLength={200} onChange={(e) => set("fullName", e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="planton-phone">{t.fields.phone}</Label>
            <Input
              id="planton-phone"
              value={form.phone}
              maxLength={40}
              inputMode="tel"
              aria-describedby="planton-phone-hint"
              onChange={(e) => set("phone", e.target.value)}
            />
            <p id="planton-phone-hint" className="text-sm text-muted-foreground">{t.hints.phone}</p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="planton-schedule">{t.fields.schedule}</Label>
            <Input id="planton-schedule" value={form.schedule} maxLength={200} onChange={(e) => set("schedule", e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="planton-order">{t.fields.order}</Label>
            <NativeSelect id="planton-order" value={form.escalationOrder} onChange={(e) => set("escalationOrder", Number(e.target.value))}>
              {ORDERS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={!isValid(form) || save.isPending}>
              <Phone aria-hidden="true" />
              {t.save}
            </Button>
            {editingId && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setEditingId(null);
                  setForm(EMPTY);
                }}
              >
                {t.cancel}
              </Button>
            )}
          </div>
        </form>
        {message?.kind === "error" && <StateMessage variant="error" message={message.text} />}
        {message?.kind === "ok" && <p role="status">{message.text}</p>}
      </section>}
      {!canWrite && message?.kind === "error" && <StateMessage variant="error" message={message.text} />}
    </div>
  );
}
