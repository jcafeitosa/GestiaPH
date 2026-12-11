import { FileSignature } from "lucide-react";
import { documentosEs } from "@/locales/es-CO/documentos.ts";
import { Alert, AlertDescription, AlertTitle } from "@/ui/alert.tsx";
import { Button } from "@/ui/button.tsx";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card.tsx";

const t = documentosEs.signatures;

/**
 * Signature requests stay disabled while the electronic-signature gate is closed (M16 RN-8, G-LEGAL-ESIGN).
 * The copy makes no claim of legal validity.
 */
export function SignatureGateCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <FileSignature aria-hidden className="size-4 text-muted-foreground" />
          {t.title}
        </CardTitle>
        <CardDescription>{t.notice}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <Alert>
          <AlertTitle>{t.title}</AlertTitle>
          <AlertDescription>{t.notice}</AlertDescription>
        </Alert>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button type="button" variant="outline" disabled aria-describedby="signature-hint" className="min-h-11 sm:min-h-8">
            {t.button}
          </Button>
          <p id="signature-hint" className="text-xs text-muted-foreground">
            {t.buttonHint}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
