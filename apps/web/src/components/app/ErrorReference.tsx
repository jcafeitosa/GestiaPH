import { useState } from "react";
import { esCO } from "@/locales/es-CO.ts";
import { Button } from "@/ui/button";

export function ErrorReference({ requestId }: { requestId: string }) {
  const [copyStatus, setCopyStatus] = useState("");
  const t = esCO.common;

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(requestId);
      setCopyStatus(t.errorReferenceCopied);
    } catch {
      setCopyStatus(t.copyErrorReferenceFailed);
    }
  }

  return (
    <div className="space-y-1 text-sm text-muted-foreground">
      <div className="flex flex-wrap items-center gap-x-3">
        <p className="min-w-0">{t.errorReference} <code className="break-all">{requestId}</code></p>
        <Button type="button" variant="outline" size="sm" onClick={() => void copyReference()}>
          {t.copyErrorReference}
        </Button>
      </div>
      <p role="status">{copyStatus}</p>
    </div>
  );
}
