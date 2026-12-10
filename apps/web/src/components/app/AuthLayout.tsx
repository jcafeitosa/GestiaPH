import type { ReactNode } from "react";
import { esCO } from "@/locales/es-CO";
import { Card, CardContent } from "@/ui/card";

/** Frame for public access pages: brand panel on wide screens, one centered card. */
export function AuthLayout({ children }: { children: ReactNode }) {
  const t = esCO.shell;
  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-sidebar p-10 text-sidebar-foreground lg:flex">
        <p className="text-lg font-semibold">{esCO.brand}</p>
        <div className="space-y-6">
          <p className="max-w-md text-3xl font-semibold tracking-tight">{t.authTagline}</p>
          <ul className="space-y-3 text-sm text-muted-foreground">
            {t.authPoints.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </div>
      </aside>
      <main id="main-content" tabIndex={-1} className="flex items-center justify-center p-4 outline-none sm:p-8">
        <div className="w-full max-w-sm">
          <Card className="shadow-xs">
            <CardContent>{children}</CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
