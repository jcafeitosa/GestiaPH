import { useQueryClient } from "@tanstack/react-query";
import { Navigate } from "react-router-dom";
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
  if (!session.data) return <Navigate to="/entrar" replace />;
  if (!copropertyId) return <CopropertyForm />;
  return children;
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
