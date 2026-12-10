import { NavLink, Outlet } from "react-router-dom";
import { PLATFORM_AREAS, PLATFORM_HOME_PATH } from "./nav.ts";
import { platformEsCO as t } from "./locale.ts";
import "./platform.css";

/** Shell for the platform (L0) context. Renders navigation only; it fetches no tenant data. */
export function PlatformLayout() {
  return (
    <div className="platform-shell">
      <aside className="platform-sidebar">
        <p className="platform-sidebar__brand">{t.headerTitle}</p>
        <nav aria-label={t.navLabel}>
          <ul className="platform-sidebar__list">
            <li>
              <NavLink
                to={PLATFORM_HOME_PATH}
                end
                className={({ isActive }) =>
                  isActive ? "platform-sidebar__link platform-sidebar__link--active" : "platform-sidebar__link"
                }
              >
                {t.homeTitle}
              </NavLink>
            </li>
            {PLATFORM_AREAS.map((area) => (
              <li key={area.id}>
                <NavLink
                  to={area.path}
                  className={({ isActive }) =>
                    isActive ? "platform-sidebar__link platform-sidebar__link--active" : "platform-sidebar__link"
                  }
                >
                  {area.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <main className="platform-main" id="main-content">
        <Outlet />
      </main>
    </div>
  );
}
