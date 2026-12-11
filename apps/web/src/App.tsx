import { lazy, Suspense } from "react";
import { MotionConfig } from "motion/react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { AuthGate } from "./auth/AuthGate.tsx";
import { AppShell } from "./components/app/AppShell.tsx";
import { AuthLayout } from "./components/app/AuthLayout.tsx";
import { AuthSplitLayout } from "./components/app/AuthSplitLayout.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";
import { Skeleton } from "./ui/skeleton.tsx";
import { featureRoutes } from "./features/registry.ts";
import NotFoundPage from "./features/not-found/NotFoundPage.tsx";

// One lazy component per registry route; built once at module load.
const pages = featureRoutes.map((route) => ({ route, Page: lazy(route.load) }));

/** `/cadastro` was renamed to `/registro`; keep old links and bookmarks working, query string included. */
function LegacySignUpRedirect() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: "/registro", search }} replace />;
}

function RouteSkeleton() {
  return (
    <div className="space-y-4 p-6" aria-hidden="true">
      <Skeleton className="h-8 w-1/3" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <Suspense fallback={<RouteSkeleton />}>
          <Routes>
            <Route path="/cadastro" element={<LegacySignUpRedirect />} />
            {pages
              .filter(({ route }) => route.access === "public")
              .map(({ route, Page }) => (
                <Route
                  key={route.path}
                  path={route.path}
                  element={
                    route.layout === "split" ? (
                      <AuthSplitLayout>
                        <Page />
                      </AuthSplitLayout>
                    ) : (
                      <AuthLayout>
                        <Page />
                      </AuthLayout>
                    )
                  }
                />
              ))}
            <Route
              element={
                <AuthGate>
                  <AppShell>
                    <ErrorBoundary>
                      <Suspense fallback={<RouteSkeleton />}>
                        <Outlet />
                      </Suspense>
                    </ErrorBoundary>
                  </AppShell>
                </AuthGate>
              }
            >
              {pages
                .filter(({ route }) => route.access === "app")
                .map(({ route, Page }) => (
                  <Route key={route.path} path={route.path} element={<Page />} />
                ))}
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </MotionConfig>
  );
}
