import type { ReactNode } from "react";
import { ThemeToggle } from "../../components/ThemeToggle.tsx";

/** Shared frame for public access pages: one column, one heading, no app navigation. */
export function AuthPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="auth-public">
      <span className="auth-public-glow" aria-hidden="true" />
      <section className="auth-page auth-glass" aria-labelledby="auth-title">
        <div className="auth-top">
          <h1 id="auth-title">{title}</h1>
          <ThemeToggle />
        </div>
        {children}
      </section>
    </div>
  );
}
