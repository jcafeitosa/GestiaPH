import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ApiError } from "../api/client.ts";
import {
  createOncallContact,
  deleteOncallContact,
  fetchOncallContacts,
  type OncallContact,
  type OncallInput,
  updateOncallContact,
} from "../api/oncall.ts";
import { DevSessionPanel } from "../components/DevSessionPanel.tsx";
import { esCO } from "../locales/es-CO.ts";
import { Button } from "../ui/button.tsx";
import { DataTable, type Column } from "../ui/DataTable.tsx";
import { Input } from "../ui/input.tsx";
import { Label } from "../ui/label.tsx";
import { StateMessage } from "../ui/StateMessage.tsx";

const PHONE_RE = /^\+?[0-9 ()-]{5,40}$/;
const ORDERS = Array.from({ length: 10 }, (_, i) => i + 1);

type FormState = { fullName: string; phone: string; schedule: string; escalationOrder: number };
const EMPTY: FormState = { fullName: "", phone: "", schedule: "", escalationOrder: 1 };

function validate(f: FormState): boolean {
  return f.fullName.trim().length > 0 && f.fullName.trim().length <= 200 && PHONE_RE.test(f.phone.trim())
    && f.schedule.trim().length > 0 && f.schedule.trim().length <= 200;
}

export function AdminPlantonPage() {
  const t = esCO.planton;
  const qc = useQueryClient();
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

  const columns: Column<OncallContact>[] = [
    { key: "order", header: t.colOrder, render: (r) => r.escalationOrder },
    { key: "name", header: t.colName, render: (r) => r.fullName },
    { key: "phone", header: t.colPhone, render: (r) => r.phone },
    { key: "schedule", header: t.colSchedule, render: (r) => r.schedule },
    {
      key: "actions",
      header: t.colActions,
      render: (r) => (
        <span>
          <Button type="button" variant="ghost" size="sm" onClick={() => startEdit(r)}>
            {t.edit}
          </Button>{" "}
          <Button type="button" variant="ghost" size="sm" onClick={() => remove.mutate(r.id)}>
            {t.remove}
          </Button>
        </span>
      ),
    },
  ];

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <section className="page" aria-labelledby="planton-title">
      <h1 id="planton-title">{t.title}</h1>
      <p>
        <Link to="/admin">{t.back}</Link>
      </p>
      <DevSessionPanel />
      <p>{t.lead}</p>

      {contacts.isPending && <StateMessage kind="loading">{t.loading}</StateMessage>}
      {contacts.isError && <StateMessage kind="error">{t.loadError}</StateMessage>}
      {contacts.data && (
        <DataTable
          caption={t.caption}
          columns={columns}
          rows={contacts.data}
          rowKey={(row) => row.id}
          emptyText={t.empty}
        />
      )}

      <h2>{editingId ? t.formEdit : t.formNew}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!validate(form)) return;
          save.mutate({
            fullName: form.fullName.trim(),
            phone: form.phone.trim(),
            schedule: form.schedule.trim(),
            escalationOrder: form.escalationOrder,
          });
        }}
      >
        <div>
          <Label htmlFor="planton-name">{t.fieldName}</Label>
          <Input id="planton-name" value={form.fullName} onChange={(e) => set("fullName", e.target.value)} maxLength={200} />
        </div>
        <div>
          <Label htmlFor="planton-phone">{t.fieldPhone}</Label>
          <Input id="planton-phone" value={form.phone} onChange={(e) => set("phone", e.target.value)} maxLength={40} inputMode="tel" />
        </div>
        <div>
          <Label htmlFor="planton-schedule">{t.fieldSchedule}</Label>
          <Input id="planton-schedule" value={form.schedule} onChange={(e) => set("schedule", e.target.value)} maxLength={200} />
        </div>
        <div>
          <Label htmlFor="planton-order">{t.fieldOrder}</Label>
          <select
            id="planton-order"
            value={form.escalationOrder}
            onChange={(e) => set("escalationOrder", Number(e.target.value))}
          >
            {ORDERS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" disabled={!validate(form) || save.isPending}>
          {t.save}
        </Button>
        {editingId && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setEditingId(null);
              setForm(EMPTY);
            }}
          >
            {t.cancel}
          </Button>
        )}
      </form>

      {message?.kind === "error" && <StateMessage kind="error">{message.text}</StateMessage>}
      {message?.kind === "ok" && <p role="status">{message.text}</p>}
    </section>
  );
}
