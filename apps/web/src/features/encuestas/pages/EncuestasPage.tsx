import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ApiError } from "@/api/client.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { useActiveMembership } from "@/auth/session.ts";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { formatDateTime } from "@/lib/format.ts";
import { encuestasEs as t } from "@/locales/es-CO/encuestas.ts";
import { Alert, AlertDescription } from "@/ui/alert";
import { Button } from "@/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card";
import { Input } from "@/ui/input";
import { Label } from "@/ui/label";
import { Textarea } from "@/ui/textarea";
import {
  POLL_KINDS,
  castVote,
  closePoll,
  createPoll,
  fetchPollResults,
  fetchPolls,
  pollCapabilities,
  publishPoll,
  toggleSelection,
  type Poll,
  type PollKind,
} from "../api.ts";

function voteErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "already_voted") return t.vote.already;
    if (error.code === "poll_not_open") return t.vote.notOpen;
    if (error.code === "no_unit_for_voter" || error.code === "unit_not_held") return t.vote.noUnit;
  }
  return t.vote.genericError;
}

function PollCard({ poll, caps }: { poll: Poll; caps: ReturnType<typeof pollCapabilities> }) {
  const queryClient = useQueryClient();
  const copropertyId = useActiveCopropertyId();
  const [selected, setSelected] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showResults, setShowResults] = useState(false);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["encuestas", copropertyId] });
  const vote = useMutation({
    mutationFn: () => castVote(poll.id, selected),
    onSuccess: (result) => {
      setError(null);
      setNotice(result.changed ? t.vote.changed : t.vote.done);
      void invalidate();
    },
    onError: (err) => setError(voteErrorMessage(err)),
  });
  const transition = useMutation({
    mutationFn: (action: "publish" | "close") => (action === "publish" ? publishPoll(poll.id) : closePoll(poll.id)),
    onSuccess: () => {
      setError(null);
      void invalidate();
    },
    onError: () => setError(t.manage.genericError),
  });
  const results = useQuery({
    queryKey: ["encuestas", copropertyId, poll.id, "results"],
    queryFn: () => fetchPollResults(poll.id),
    enabled: showResults && caps.canSeeResults,
  });

  const open = poll.status === "published";
  const labelOf = (optionId: string) =>
    poll.options.find((o) => o.id === optionId)?.label ?? t.manage.others;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {poll.title}
          <StatusBadge tone={open ? "success" : poll.status === "draft" ? "warning" : "neutral"}>
            {t.status[poll.status]}
          </StatusBadge>
        </CardTitle>
        <CardDescription>
          {t.kind[poll.kind]}
          {poll.anonymous ? ` · ${t.anonymous}` : ""} ·{" "}
          {t.window(formatDateTime(poll.opens_at), formatDateTime(poll.closes_at))}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {caps.canVote && open ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium">
              {poll.kind === "votacion_multiple" ? t.vote.chooseMany(poll.options.length) : t.vote.chooseOne}
            </legend>
            {poll.options.map((option) => (
              <label key={option.id} className="flex items-center gap-2 text-sm">
                <input
                  type={poll.kind === "votacion_multiple" ? "checkbox" : "radio"}
                  name={`poll-${poll.id}`}
                  checked={selected.includes(option.id)}
                  onChange={() => setSelected((prev) => toggleSelection(poll.kind, prev, option.id))}
                />
                {option.label}
              </label>
            ))}
            <Button
              type="button"
              disabled={selected.length === 0 || vote.isPending}
              onClick={() => vote.mutate()}
              className="self-start"
            >
              {vote.isPending ? t.vote.pending : t.vote.submit}
            </Button>
          </fieldset>
        ) : (
          <ul className="list-disc pl-5 text-sm">
            {poll.options.map((option) => (
              <li key={option.id}>{option.label}</li>
            ))}
          </ul>
        )}

        {notice ? (
          <Alert>
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        ) : null}
        {error ? <StateMessage variant="error" message={error} /> : null}

        <div className="flex flex-wrap gap-2">
          {caps.canManage && poll.status === "draft" ? (
            <Button type="button" variant="outline" disabled={transition.isPending} onClick={() => transition.mutate("publish")}>
              {t.manage.publish}
            </Button>
          ) : null}
          {caps.canClose && open ? (
            <Button type="button" variant="outline" disabled={transition.isPending} onClick={() => transition.mutate("close")}>
              {t.manage.close}
            </Button>
          ) : null}
          {caps.canSeeResults ? (
            <Button type="button" variant="ghost" onClick={() => setShowResults((v) => !v)}>
              {t.manage.results}
            </Button>
          ) : null}
        </div>

        {showResults && caps.canSeeResults ? (
          results.isPending ? (
            <p className="text-sm">…</p>
          ) : results.isError ? (
            <StateMessage variant="error" message={t.manage.genericError} />
          ) : !results.data.visible ? (
            <p className="text-sm">{t.manage.resultsHidden}</p>
          ) : (
            <div className="flex flex-col gap-1 text-sm">
              <p className="font-medium">{t.manage.totalResponses(results.data.totalResponses)}</p>
              {results.data.options.map((row) => (
                <p key={row.optionId}>
                  {labelOf(row.optionId)}: {row.votes === null ? t.manage.withheld : row.votes}
                </p>
              ))}
              {results.data.suppressed ? <p>{t.manage.resultsSuppressed}</p> : null}
            </div>
          )
        ) : null}
      </CardContent>
    </Card>
  );
}

function CreatePollForm() {
  const queryClient = useQueryClient();
  const copropertyId = useActiveCopropertyId();
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<PollKind>("sondeo");
  const [optionsText, setOptionsText] = useState("");
  const [opensAt, setOpensAt] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const [allowResidents, setAllowResidents] = useState(false);
  const [anonymous, setAnonymous] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () =>
      createPoll({
        title: title.trim(),
        kind,
        options: optionsText.split("\n").map((o) => o.trim()).filter(Boolean),
        opensAt: new Date(opensAt).toISOString(),
        closesAt: new Date(closesAt).toISOString(),
        allowResidents,
        anonymous,
      }),
    onSuccess: () => {
      setError(null);
      setNotice(t.manage.created);
      setTitle("");
      setOptionsText("");
      void queryClient.invalidateQueries({ queryKey: ["encuestas", copropertyId] });
    },
    onError: () => setError(t.manage.genericError),
  });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.manage.createTitle}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Label htmlFor="poll-title">{t.manage.titleLabel}</Label>
            <Input id="poll-title" value={title} maxLength={160} required onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="poll-kind">{t.manage.kindLabel}</Label>
            <select
              id="poll-kind"
              className="border-input bg-background h-9 rounded-md border px-2 text-sm"
              value={kind}
              onChange={(e) => setKind(e.target.value as PollKind)}
            >
              {POLL_KINDS.map((k) => (
                <option key={k} value={k}>
                  {t.kind[k]}
                </option>
              ))}
            </select>
          </div>
          {kind !== "likert" ? (
            <div className="flex flex-col gap-1">
              <Label htmlFor="poll-options">{t.manage.optionsLabel}</Label>
              <Textarea id="poll-options" value={optionsText} required rows={4} onChange={(e) => setOptionsText(e.target.value)} />
            </div>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor="poll-opens">{t.manage.opensLabel}</Label>
              <Input id="poll-opens" type="datetime-local" required value={opensAt} onChange={(e) => setOpensAt(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="poll-closes">{t.manage.closesLabel}</Label>
              <Input id="poll-closes" type="datetime-local" required value={closesAt} onChange={(e) => setClosesAt(e.target.value)} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={allowResidents} onChange={(e) => setAllowResidents(e.target.checked)} />
            {t.manage.allowResidents}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
            {t.manage.anonymous}
          </label>
          {notice ? (
            <Alert>
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          ) : null}
          {error ? <StateMessage variant="error" message={error} /> : null}
          <Button type="submit" disabled={create.isPending} className="self-start">
            {create.isPending ? t.manage.creating : t.manage.create}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function EncuestasPage() {
  const copropertyId = useActiveCopropertyId();
  const membership = useActiveMembership();
  const caps = pollCapabilities(membership.active?.roles ?? []);
  const query = useQuery({
    queryKey: ["encuestas", copropertyId],
    queryFn: fetchPolls,
    enabled: copropertyId !== null,
  });
  const forbidden = query.error instanceof ApiError && query.error.status === 403;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />
      <Alert>
        <AlertDescription>{query.data?.disclaimer ?? t.disclaimer}</AlertDescription>
      </Alert>
      {forbidden ? (
        <StateMessage variant="error" message={t.forbidden} />
      ) : query.isError ? (
        <StateMessage variant="error" error={query.error} retryLabel={t.retry} onRetry={() => query.refetch()} />
      ) : query.isPending ? (
        <p className="text-sm">…</p>
      ) : query.data.items.length === 0 ? (
        <p className="text-sm">{t.empty}</p>
      ) : (
        query.data.items.map((poll) => <PollCard key={poll.id} poll={poll} caps={caps} />)
      )}
      {caps.canManage ? <CreatePollForm /> : null}
    </div>
  );
}
