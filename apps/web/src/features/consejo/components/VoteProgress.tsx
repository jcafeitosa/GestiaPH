import { consejoEs } from "@/locales/es-CO/consejo.ts";

const t = consejoEs.aprobaciones;

/** Votes cast against votes required for one approval. Labelled for assistive tech; not a chart. */
export function VoteProgress({ title, cast, required }: { title: string; cast: number; required: number }) {
  const percent = required === 0 ? 0 : Math.min(100, Math.round((cast / required) * 100));
  return (
    <div className="flex min-w-40 flex-col gap-1">
      <div
        role="progressbar"
        aria-label={t.progressLabel(title)}
        aria-valuemin={0}
        aria-valuemax={required}
        aria-valuenow={Math.min(cast, required)}
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] motion-reduce:transition-none"
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className="text-xs text-muted-foreground">{t.votesProgress(cast, required)}</span>
    </div>
  );
}
