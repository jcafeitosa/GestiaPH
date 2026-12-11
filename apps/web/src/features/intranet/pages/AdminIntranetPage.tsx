import { useState, type FormEvent } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/api/client.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { FormField } from "@/components/app/FormField.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { intranetEs } from "@/locales/es-CO/intranet.ts";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { NativeSelect, NativeSelectOption } from "@/ui/native-select";
import { Textarea } from "@/ui/textarea";
import {
  createPost,
  fetchManagePostsPage,
  updatePost,
  type CreatePostInput,
  type IntranetPost,
} from "../api.ts";

const t = intranetEs.admin;
const KINDS = ["news", "notice", "utility"] as const;
const AUDIENCES = ["all", "owners"] as const;
const EMPTY: CreatePostInput = { kind: "news", title: "", body: "", audience: "all", pinned: false, publish: false };
const STATUS_TONE = { draft: "neutral", published: "success", archived: "warning" } as const;

export default function AdminIntranetPage() {
  const qc = useQueryClient();
  const copropertyId = useActiveCopropertyId();
  const [form, setForm] = useState<CreatePostInput>(EMPTY);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const key = ["intranet", copropertyId, "manage"];

  const list = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => fetchManagePostsPage({ cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled: copropertyId !== null,
  });
  const forbidden = list.error instanceof ApiError && list.error.status === 403;
  const rows = list.data?.pages.flatMap((p) => p.items) ?? [];

  const create = useMutation({
    mutationFn: createPost,
    onSuccess: () => {
      setMessage({ kind: "ok", text: t.saved });
      setForm(EMPTY);
      void qc.invalidateQueries({ queryKey: ["intranet", copropertyId] });
    },
    onError: () => setMessage({ kind: "error", text: t.saveError }),
  });
  const update = useMutation({
    mutationFn: (v: { id: string; patch: Parameters<typeof updatePost>[1] }) => updatePost(v.id, v.patch),
    onSuccess: () => {
      setMessage({ kind: "ok", text: t.updated });
      void qc.invalidateQueries({ queryKey: ["intranet", copropertyId] });
    },
    onError: () => setMessage({ kind: "error", text: t.updateError }),
  });

  const columns: DataColumn<IntranetPost>[] = [
    { id: "title", header: t.columns.title, cell: (r) => <span className="font-medium">{r.title}</span> },
    { id: "kind", header: t.columns.kind, cell: (r) => intranetEs.kinds[r.kind] },
    { id: "status", header: t.columns.status, cell: (r) => <StatusBadge tone={STATUS_TONE[r.status]}>{intranetEs.statuses[r.status]}</StatusBadge> },
    { id: "audience", header: t.columns.audience, cell: (r) => intranetEs.audiences[r.audience] },
    {
      id: "actions",
      header: t.columns.actions,
      cell: (r) => (
        <div className="flex flex-wrap gap-2">
          {r.status === "draft" ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => update.mutate({ id: r.id, patch: { status: "published" } })}>
              {t.publish}
            </Button>
          ) : null}
          {r.status !== "archived" ? (
            <>
              <Button type="button" variant="ghost" size="sm" onClick={() => update.mutate({ id: r.id, patch: { pinned: !r.pinned } })}>
                {r.pinned ? t.unpin : t.pin}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => update.mutate({ id: r.id, patch: { status: "archived" } })}>
                {t.archive}
              </Button>
            </>
          ) : null}
        </div>
      ),
    },
  ];

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    if (form.title.trim().length === 0 || form.body.trim().length === 0) return;
    create.mutate({ ...form, title: form.title.trim(), body: form.body.trim() });
  }
  const set = <K extends keyof CreatePostInput>(k: K, v: CreatePostInput[K]) => setForm((p) => ({ ...p, [k]: v }));

  if (forbidden) return <StateMessage variant="error" message={t.forbidden} />;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />
      {message ? (
        <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "error" ? "text-sm text-destructive" : "text-sm text-success"}>
          {message.text}
        </p>
      ) : null}

      {list.isError ? (
        <StateMessage variant="error" message={t.loadError} />
      ) : (
        <DataTable caption={t.listCaption} columns={columns} rows={rows} getRowId={(r) => r.id} isLoading={list.isPending} emptyMessage={t.empty} />
      )}
      {list.hasNextPage ? (
        <div>
          <Button variant="outline" disabled={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>
            {t.more}
          </Button>
        </div>
      ) : null}

      <section aria-labelledby="intranet-form-title" className="flex max-w-xl flex-col gap-4">
        <h2 id="intranet-form-title" className="text-lg font-semibold">{t.form.title}</h2>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <FormField id="post-kind" label={t.form.kind}>
            {(c) => (
              <NativeSelect {...c} value={form.kind} onChange={(e) => set("kind", e.target.value as CreatePostInput["kind"])}>
                {KINDS.map((k) => (
                  <NativeSelectOption key={k} value={k}>{intranetEs.kinds[k]}</NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </FormField>
          <FormField id="post-title" label={t.form.titleField}>
            {(c) => <Input {...c} value={form.title} maxLength={200} onChange={(e) => set("title", e.target.value)} className="min-h-11 md:min-h-9" />}
          </FormField>
          <FormField id="post-body" label={t.form.body}>
            {(c) => <Textarea {...c} value={form.body} maxLength={20000} rows={6} onChange={(e) => set("body", e.target.value)} />}
          </FormField>
          <FormField id="post-audience" label={t.form.audience}>
            {(c) => (
              <NativeSelect {...c} value={form.audience} onChange={(e) => set("audience", e.target.value as CreatePostInput["audience"])}>
                {AUDIENCES.map((a) => (
                  <NativeSelectOption key={a} value={a}>{intranetEs.audiences[a]}</NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </FormField>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.pinned} onChange={(e) => set("pinned", e.target.checked)} />
            {t.form.pinned}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.publish} onChange={(e) => set("publish", e.target.checked)} />
            {t.form.publishNow}
          </label>
          <div>
            <SubmitButton pending={create.isPending} done={create.isSuccess} pendingLabel={t.form.pending} doneLabel={t.form.done} className="min-h-11 md:min-h-9">
              {t.form.submit}
            </SubmitButton>
          </div>
        </form>
      </section>
    </div>
  );
}
