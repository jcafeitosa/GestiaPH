import type { ReactNode } from "react";

type StatTileProps = {
  label: string;
  value: ReactNode;
  /** Short line under the value, e.g. the source or period. Never a decorative sentence. */
  hint?: string;
};

/** One number, one label. Values use tabular figures so columns of numbers align. */
export function StatTile({ label, value, hint }: StatTileProps) {
  return (
    <div className="stat-tile">
      <dt className="stat-tile__label">{label}</dt>
      <dd className="stat-tile__value">{value}</dd>
      {hint && <dd className="stat-tile__hint">{hint}</dd>}
    </div>
  );
}
