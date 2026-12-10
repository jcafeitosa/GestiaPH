import type { ReactNode } from "react";

/** Shared frame for public access pages: one column, one heading, no app navigation. */
export function AuthPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="auth-page" aria-labelledby="auth-title">
      <h1 id="auth-title">{title}</h1>
      {children}
    </section>
  );
}
