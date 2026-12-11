import type { ReactNode } from "react";
import { esCO } from "@/locales/es-CO";
import { Card, CardContent } from "@/ui/card";

/**
 * Two-column auth frame (login-04 / signup-04 layout): the form on the left and the GestiaPH brand
 * panel on the right. Used by /entrar, /registro, /recuperar, /restablecer and /mfa. Invitation keeps AuthLayout.
 */
export function AuthSplitLayout({ children }: { children: ReactNode }) {
  const t = esCO.shell;
  return (
    <div className="flex min-h-svh items-center justify-center bg-muted p-6 md:p-10">
      <div className="w-full max-w-sm md:max-w-4xl">
        <Card className="overflow-hidden p-0">
          <CardContent className="grid p-0 md:grid-cols-2">
            <main id="main-content" tabIndex={-1} className="p-6 outline-none md:p-8">
              {children}
            </main>
            <aside className="relative hidden flex-col justify-between bg-sidebar p-8 text-sidebar-foreground md:flex">
              <p className="text-lg font-semibold">{esCO.brand}</p>
              <div className="space-y-5">
                <p className="text-2xl font-semibold tracking-tight">{t.authTagline}</p>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  {t.authPoints.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>
            </aside>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
