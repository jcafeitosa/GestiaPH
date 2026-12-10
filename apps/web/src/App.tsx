import { lazy, Suspense, type ComponentType } from "react";
import { NavLink, Route, Routes } from "react-router-dom";
import { AccountBar, AuthGate } from "./auth/AuthGate.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";
import { esCO } from "./locales/es-CO.ts";
import { PlatformLayout } from "./platform/PlatformLayout.tsx";
import { PlatformAreaPage, PlatformHomePage } from "./platform/PlatformPages.tsx";
import { PLATFORM_AREAS } from "./platform/nav.ts";

// Each page module exports a named component; lazy() needs a default export.
function lazyNamed<K extends string>(
  load: () => Promise<Record<K, ComponentType>>,
  name: K,
) {
  return lazy(async () => ({ default: (await load())[name] }));
}

const HomePage = lazyNamed(() => import("./pages/HomePage.tsx"), "HomePage");
const LoginPage = lazyNamed(() => import("./pages/auth/LoginPage.tsx"), "LoginPage");
const SignUpPage = lazyNamed(() => import("./pages/auth/SignUpPage.tsx"), "SignUpPage");
const ConsejoPage = lazyNamed(() => import("./pages/ConsejoPage.tsx"), "ConsejoPage");
const ConsejoAprobacionesPage = lazyNamed(
  () => import("./pages/ConsejoAprobacionesPage.tsx"),
  "ConsejoAprobacionesPage",
);
const ConsejoCalendarioPage = lazyNamed(
  () => import("./pages/ConsejoCalendarioPage.tsx"),
  "ConsejoCalendarioPage",
);
const ConsejoFinanzasPage = lazyNamed(
  () => import("./pages/ConsejoFinanzasPage.tsx"),
  "ConsejoFinanzasPage",
);
const AdminPage = lazyNamed(() => import("./pages/AdminPage.tsx"), "AdminPage");
const AdminReservasPage = lazyNamed(
  () => import("./pages/AdminReservasPage.tsx"),
  "AdminReservasPage",
);
const AdminTareasPage = lazyNamed(
  () => import("./pages/AdminTareasPage.tsx"),
  "AdminTareasPage",
);
const PorteriaPage = lazyNamed(() => import("./pages/PorteriaPage.tsx"), "PorteriaPage");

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
        <AccountBar />
      </header>
      <main id="main-content">
        <ErrorBoundary>
          <Suspense fallback={<p role="status">{esCO.common.loading}</p>}>
          <Routes>
            <Route path="/entrar" element={<LoginPage />} />
            <Route path="/cadastro" element={<SignUpPage />} />
            <Route
              path="*"
              element={
                <AuthGate>
                  <Suspense fallback={<p role="status">{esCO.common.loading}</p>}>
                    <Routes>
                      <Route path="/" element={<HomePage />} />
                      <Route path="/consejo" element={<ConsejoPage />} />
                      <Route path="/consejo/aprobaciones" element={<ConsejoAprobacionesPage />} />
                      <Route path="/consejo/calendario" element={<ConsejoCalendarioPage />} />
                      <Route path="/consejo/finanzas" element={<ConsejoFinanzasPage />} />
                      <Route path="/admin" element={<AdminPage />} />
                      <Route path="/admin/reservas" element={<AdminReservasPage />} />
                      <Route path="/admin/tareas" element={<AdminTareasPage />} />
                      <Route path="/porteria" element={<PorteriaPage />} />
                      <Route path="/plataforma" element={<PlatformLayout />}>
                        <Route index element={<PlatformHomePage />} />
                        {PLATFORM_AREAS.map((area) => (
                          <Route
                            key={area.id}
                            path={area.path.slice("/plataforma/".length)}
                            element={<PlatformAreaPage area={area} />}
                          />
                        ))}
                      </Route>
                    </Routes>
                  </Suspense>
                </AuthGate>
              }
            />
          </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  );
}
