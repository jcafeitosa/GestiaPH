import { Link } from "react-router-dom";
import { esCO } from "../locales/es-CO.ts";

export function HomePage() {
  const t = esCO.home;
  const entries = [
    { to: "/consejo", label: t.consejoCta },
    { to: "/admin", label: t.adminCta },
    { to: "/porteria", label: t.porteriaCta },
  ];
  return (
    <section className="page">
      <h1>{t.title}</h1>
      <p className="lede">{t.lead}</p>
      <nav aria-label={t.title}>
        <ul className="entry-list">
          {entries.map((e) => (
            <li key={e.to}>
              <Link to={e.to}>{e.label}</Link>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}
