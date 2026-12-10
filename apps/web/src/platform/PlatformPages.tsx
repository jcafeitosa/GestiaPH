import { PLATFORM_AREAS } from "./nav.ts";
import { platformEsCO as t } from "./locale.ts";
import { StatTile } from "../ui/StatTile.tsx";
import { StateMessage } from "../ui/StateMessage.tsx";
import type { PlatformArea } from "./nav.ts";

/** Home of the platform shell: one tile per area, no numbers until a module is connected. */
export function PlatformHomePage() {
  return (
    <section aria-labelledby="platform-home-title">
      <header className="platform-header">
        <h1 id="platform-home-title">{t.homeTitle}</h1>
        <p className="meta">{t.homeLead}</p>
      </header>
      <dl className="platform-grid">
        {PLATFORM_AREAS.map((area) => (
          <StatTile key={area.id} label={area.label} value="—" hint={`${t.statHintModule} ${area.module}`} />
        ))}
      </dl>
      <StateMessage kind="empty">{t.homeEmpty}</StateMessage>
    </section>
  );
}

/** Shell for one platform area. Shows what it will own and its module; never calls the API in this stage. */
export function PlatformAreaPage({ area }: { area: PlatformArea }) {
  return (
    <section aria-labelledby={`${area.id}-title`}>
      <header className="platform-header">
        <h1 id={`${area.id}-title`}>{area.label}</h1>
        <p className="meta">
          {area.description} {t.areaStatusLabel}: {area.module}.
        </p>
      </header>
      <div className="platform-card">
        <StateMessage kind="empty">{t.areaEmpty}</StateMessage>
        <p className="meta">{t.areaStatusPending}</p>
      </div>
    </section>
  );
}
