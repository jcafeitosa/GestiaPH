import { Link } from "react-router-dom";
import { esCO } from "../locales/es-CO.ts";

export function HomePage() {
  const t = esCO.home;
  return (
    <section className="page">
      <h1>{t.title}</h1>
      <p>{t.lead}</p>
      <p>
        <Link to="/consejo" className="button-link">
          {t.consejoCta}
        </Link>{" "}
        <Link to="/admin" className="button-link">
          {t.adminCta}
        </Link>{" "}
        <Link to="/porteria" className="button-link">
          {t.porteriaCta}
        </Link>
      </p>
    </section>
  );
}