import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useId, useState, type ReactNode } from "react";
import { esCO } from "../locales/es-CO.ts";
import { authClient } from "./client.ts";
import {
  changeActiveCoproperty,
  isCopropertyId,
  useActiveCopropertyId,
} from "./active-coproperty.ts";

/**
 * Production: requires a Better Auth session and an active coproperty before rendering the app.
 * Dev builds skip login: the API accepts the dev identity headers (see DevSessionPanel).
 */
export function AuthGate({ children }: { children: ReactNode }) {
  if (import.meta.env.DEV) return children;
  return <ProductionGate>{children}</ProductionGate>;
}

function ProductionGate({ children }: { children: ReactNode }) {
  const session = authClient.useSession();
  const copropertyId = useActiveCopropertyId();

  if (session.isPending) {
    return <p role="status">{esCO.auth.sessionLoading}</p>;
  }
  if (!session.data) return <SignInForm />;
  if (!copropertyId) return <CopropertyForm />;
  return children;
}

function SignInForm() {
  const t = esCO.auth;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const emailId = useId();
  const passwordId = useId();

  const signIn = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.signIn.email({
        email: email.trim(),
        password,
      });
      if (error) throw new Error(t.signInError);
    },
    onSuccess: () => setPassword(""),
  });

  return (
    <section className="page" aria-labelledby={`${emailId}-title`}>
      <h1 id={`${emailId}-title`}>{t.signIn}</h1>
      <form
        className="dev-form"
        onSubmit={(e) => {
          e.preventDefault();
          signIn.mutate();
        }}
      >
        <label htmlFor={emailId}>{t.email}</label>
        <input
          id={emailId}
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <label htmlFor={passwordId}>{t.password}</label>
        <input
          id={passwordId}
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button type="submit" disabled={signIn.isPending}>
          {t.signInSubmit}
        </button>
      </form>
      {signIn.isError && (
        <p className="error" role="alert">
          {signIn.error.message}
        </p>
      )}
    </section>
  );
}

function CopropertyForm() {
  const t = esCO.auth;
  const qc = useQueryClient();
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);
  const inputId = useId();

  return (
    <section className="page" aria-labelledby={`${inputId}-title`}>
      <h1 id={`${inputId}-title`}>{t.copropertyTitle}</h1>
      <form
        className="dev-form"
        onSubmit={(e) => {
          e.preventDefault();
          const trimmed = value.trim();
          if (!isCopropertyId(trimmed)) {
            setInvalid(true);
            return;
          }
          changeActiveCoproperty(qc, trimmed);
        }}
      >
        <label htmlFor={inputId}>{t.copropertyLabel}</label>
        <input
          id={inputId}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setInvalid(false);
          }}
          aria-invalid={invalid}
          aria-describedby={`${inputId}-hint`}
          autoComplete="off"
        />
        <p id={`${inputId}-hint`} className="meta">
          {invalid ? t.copropertyInvalid : t.copropertyHint}
        </p>
        <button type="submit">{t.copropertySubmit}</button>
      </form>
    </section>
  );
}

/** Header controls for the production session. Renders nothing in dev builds. */
export function AccountBar() {
  if (import.meta.env.DEV) return null;
  return <AccountControls />;
}

function AccountControls() {
  const t = esCO.auth;
  const qc = useQueryClient();
  const session = authClient.useSession();
  if (!session.data) return null;

  return (
    <div className="account-bar">
      <button type="button" onClick={() => changeActiveCoproperty(qc, null)}>
        {t.changeCoproperty}
      </button>
      <button
        type="button"
        onClick={() => {
          void authClient.signOut().finally(() => {
            changeActiveCoproperty(qc, null);
          });
        }}
      >
        {t.signOut}
      </button>
    </div>
  );
}
