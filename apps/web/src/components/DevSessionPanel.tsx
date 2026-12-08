import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  readDevSession,
  writeDevSession,
} from "../api/dev-session.ts";
import { esCO } from "../locales/es-CO.ts";

export function DevSessionPanel() {
  const t = esCO.consejo;
  const qc = useQueryClient();
  const [dev, setDev] = useState(readDevSession);

  return (
    <details className="dev-panel">
      <summary>{t.devTitle}</summary>
      <form
        className="dev-form"
        onSubmit={(e) => {
          e.preventDefault();
          writeDevSession(dev.userId, dev.copropertyId);
          void qc.invalidateQueries();
        }}
      >
        <label>
          {t.devUser}
          <input
            value={dev.userId}
            onChange={(e) =>
              setDev((d) => ({ ...d, userId: e.target.value }))
            }
            autoComplete="off"
          />
        </label>
        <label>
          {t.devCoproperty}
          <input
            value={dev.copropertyId}
            onChange={(e) =>
              setDev((d) => ({ ...d, copropertyId: e.target.value }))
            }
            autoComplete="off"
          />
        </label>
        <button type="submit">{t.saveDev}</button>
      </form>
    </details>
  );
}