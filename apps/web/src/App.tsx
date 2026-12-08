import { Routes, Route, NavLink } from "react-router-dom";
import { HomePage } from "./pages/HomePage.tsx";
import { ConsejoPage } from "./pages/ConsejoPage.tsx";
import { ConsejoAprobacionesPage } from "./pages/ConsejoAprobacionesPage.tsx";
import { ConsejoCalendarioPage } from "./pages/ConsejoCalendarioPage.tsx";
import { ConsejoFinanzasPage } from "./pages/ConsejoFinanzasPage.tsx";
import { AdminPage } from "./pages/AdminPage.tsx";
import { AdminReservasPage } from "./pages/AdminReservasPage.tsx";
import { AdminTareasPage } from "./pages/AdminTareasPage.tsx";
import { PorteriaPage } from "./pages/PorteriaPage.tsx";
import { esCO } from "./locales/es-CO.ts";

export function App() {
  const t = esCO.nav;
  return (
    <div className="app-layout">
      <header className="app-header">
        <p className="brand">{esCO.brand}</p>
        <nav aria-label={t.main}>
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              isActive ? "nav-link nav-link--active" : "nav-link"
            }
          >
            {t.home}
          </NavLink>
          <NavLink
            to="/consejo"
            className={({ isActive }) =>
              isActive ? "nav-link nav-link--active" : "nav-link"
            }
          >
            {t.consejo}
          </NavLink>
          <NavLink
            to="/admin"
            className={({ isActive }) =>
              isActive ? "nav-link nav-link--active" : "nav-link"
            }
          >
            {t.admin}
          </NavLink>
          <NavLink
            to="/porteria"
            className={({ isActive }) =>
              isActive ? "nav-link nav-link--active" : "nav-link"
            }
          >
            {t.porteria}
          </NavLink>
        </nav>
      </header>
      <main id="main-content">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/consejo" element={<ConsejoPage />} />
          <Route
            path="/consejo/aprobaciones"
            element={<ConsejoAprobacionesPage />}
          />
          <Route
            path="/consejo/calendario"
            element={<ConsejoCalendarioPage />}
          />
          <Route path="/consejo/finanzas" element={<ConsejoFinanzasPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/reservas" element={<AdminReservasPage />} />
          <Route path="/admin/tareas" element={<AdminTareasPage />} />
          <Route path="/porteria" element={<PorteriaPage />} />
        </Routes>
      </main>
    </div>
  );
}