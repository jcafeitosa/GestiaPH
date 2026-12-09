import { useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { readDevUserId, writeDevUserId } from "../api/dev-session.ts";
import { changeActiveCoproperty, getActiveCopropertyId } from "../auth/active-coproperty.ts";
import { esCO } from "../locales/es-CO.ts";

/** Renders only in development builds; production output carries no dev identity UI. */
export function DevSessionPanel() {
  if (!import.meta.env.DEV) return null;
  return <DevSessionForm />;
}

function DevSessionForm() {
  const t = esCO.consejo;
  const qc = useQueryClient();
  const [userId, setUserId] = useState(readDevUserId);
  const [copropertyId, setCopropertyId] = useState(
    () => getActiveCopropertyId() ?? "",
  );
  const id = useId();
  const userInputId = `${id}-user`;
  const copropertyInputId = `${id}-coproperty`;

  return (
    <details className="dev-panel">
      <summary>{t.devTitle}</summary>
      <form
        className="dev-form"
        onSubmit={(e) => {
          e.preventDefault();
          writeDevUserId(userId);
          changeActiveCoproperty(qc, copropertyId);
        }}
      >
        <label htmlFor={userInputId}>{t.devUser}</label>
        <input
          id={userInputId}
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          autoComplete="off"
        />
        <label htmlFor={copropertyInputId}>{t.devCoproperty}</label>
        <input
          id={copropertyInputId}
          value={copropertyId}
          onChange={(e) => setCopropertyId(e.target.value)}
          autoComplete="off"
        />
        <button type="submit">{t.saveDev}</button>
      </form>
    </details>
  );
}
