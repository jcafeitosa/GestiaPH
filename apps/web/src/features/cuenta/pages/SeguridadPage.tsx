import { useQueryClient } from "@tanstack/react-query";
import QRCode from "qrcode";
import { useEffect, useState, type FormEvent } from "react";
import { authClient } from "@/auth/client.ts";
import { usePlatformTwoFactor } from "@/auth/session.ts";
import { FormField } from "@/components/app/FormField.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { cuentaEs } from "@/locales/es-CO/cuenta.ts";
import { Alert, AlertDescription } from "@/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card";
import { Input } from "@/ui/input";

type Enrollment = { totpURI: string; backupCodes: string[] };

/** Pulls the base32 secret out of an otpauth:// URI, so it can be typed into an app by hand. */
function secretFromUri(uri: string): string {
  try {
    return new URL(uri).searchParams.get("secret") ?? "";
  } catch {
    return "";
  }
}

/**
 * Two-factor enrollment (M2 D-2, CEO decision 2026-12-10). Password confirms the user, the server returns a
 * TOTP URI and backup codes, and the first valid code from the app turns the factor on.
 */
export default function SeguridadPage() {
  const twoFactor = usePlatformTwoFactor();
  const queryClient = useQueryClient();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [qrFailed, setQrFailed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [regenPassword, setRegenPassword] = useState("");
  const [regenPending, setRegenPending] = useState(false);
  const [regenError, setRegenError] = useState<string | null>(null);
  const [regenCodes, setRegenCodes] = useState<string[] | null>(null);

  useEffect(() => {
    if (!enrollment) return;
    let cancelled = false;
    QRCode.toDataURL(enrollment.totpURI, { margin: 1, width: 220 }).then(
      (url) => {
        if (!cancelled) setQr(url);
      },
      () => {
        if (!cancelled) setQrFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [enrollment]);

  if (twoFactor.isPending) return <p role="status">{cuentaEs.title}</p>;

  const enabled = twoFactor.data === true || done;

  async function regenerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRegenPending(true);
    setRegenError(null);
    const result = await authClient.twoFactor.generateBackupCodes({ password: regenPassword });
    setRegenPending(false);
    const data = result.data;
    if (result.error || !data || !("backupCodes" in data)) {
      setRegenError(result.error?.message?.toLowerCase().includes("password") ? cuentaEs.invalidPassword : cuentaEs.genericError);
      return;
    }
    setRegenPassword("");
    setRegenCodes(data.backupCodes);
  }

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await authClient.twoFactor.enable({ password });
    setPending(false);
    const data = result.data;
    if (result.error || !data || !("totpURI" in data)) {
      setError(result.error?.message?.toLowerCase().includes("password") ? cuentaEs.invalidPassword : cuentaEs.genericError);
      return;
    }
    setPassword("");
    setQr(null);
    setQrFailed(false);
    setEnrollment({ totpURI: data.totpURI, backupCodes: data.backupCodes });
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await authClient.twoFactor.verifyTotp({ code });
    setPending(false);
    if (result.error) {
      setError(cuentaEs.invalidCode);
      return;
    }
    setDone(true);
    setCode("");
    // Sessions are cached per identity: refreshing them lets the platform gate see the new factor.
    await queryClient.invalidateQueries({ queryKey: ["session"] });
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={cuentaEs.title} description={cuentaEs.description} />

      {enabled ? (
        <Alert>
          <AlertDescription>{done ? cuentaEs.done : cuentaEs.enabled}</AlertDescription>
        </Alert>
      ) : null}

      {!enabled && !enrollment ? (
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle>{cuentaEs.start}</CardTitle>
            <CardDescription>{cuentaEs.passwordHint}</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-4" onSubmit={start}>
              <FormField id="cuenta-password" label={cuentaEs.password}>
                {(control) => (
                  <Input
                    {...control}
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                )}
              </FormField>
              {error ? <StateMessage variant="error" message={error} /> : null}
              <SubmitButton pending={pending} done={false} pendingLabel={cuentaEs.startPending} doneLabel={cuentaEs.start}>
                {cuentaEs.start}
              </SubmitButton>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {enabled ? (
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle>{cuentaEs.regenerateTitle}</CardTitle>
            <CardDescription>{cuentaEs.regenerateHint}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {regenCodes ? (
              <section aria-live="polite" className="flex flex-col gap-2">
                <p className="text-sm">{cuentaEs.regenerateDone}</p>
                <ul className="grid grid-cols-2 gap-1 font-mono text-sm">
                  {regenCodes.map((backup) => (
                    <li key={backup}>{backup}</li>
                  ))}
                </ul>
              </section>
            ) : null}
            <form className="flex flex-col gap-4" onSubmit={regenerate}>
              <FormField id="cuenta-regen-password" label={cuentaEs.password}>
                {(control) => (
                  <Input
                    {...control}
                    type="password"
                    autoComplete="current-password"
                    required
                    value={regenPassword}
                    onChange={(e) => setRegenPassword(e.target.value)}
                  />
                )}
              </FormField>
              {regenError ? <StateMessage variant="error" message={regenError} /> : null}
              <SubmitButton pending={regenPending} done={false} pendingLabel={cuentaEs.regeneratePending} doneLabel={cuentaEs.regenerateSubmit}>
                {cuentaEs.regenerateSubmit}
              </SubmitButton>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {!enabled && enrollment ? (
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle>{cuentaEs.scanTitle}</CardTitle>
            <CardDescription>
              {cuentaEs.scanHint} <code className="font-mono text-xs break-all">{secretFromUri(enrollment.totpURI)}</code>
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            {qrFailed && <StateMessage variant="error" message={cuentaEs.qrError} />}
            {qr ? <img src={qr} alt={cuentaEs.qrAlt} width={220} height={220} className="self-center" /> : null}
            <section aria-labelledby="backup-title" className="flex flex-col gap-2">
              <h2 id="backup-title" className="text-sm font-medium">{cuentaEs.backupTitle}</h2>
              <p className="text-sm text-muted-foreground">{cuentaEs.backupHint}</p>
              <ul className="grid grid-cols-2 gap-1 font-mono text-sm">
                {enrollment.backupCodes.map((backup) => (
                  <li key={backup}>{backup}</li>
                ))}
              </ul>
            </section>
            <form className="flex flex-col gap-4" onSubmit={verify}>
              <FormField id="cuenta-code" label={cuentaEs.code}>
                {(control) => (
                  <Input
                    {...control}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  />
                )}
              </FormField>
              {error ? <StateMessage variant="error" message={error} /> : null}
              <SubmitButton pending={pending} done={false} pendingLabel={cuentaEs.verifyPending} doneLabel={cuentaEs.verify}>
                {cuentaEs.verify}
              </SubmitButton>
            </form>
          </CardContent>
        </Card>
      ) : null}

    </div>
  );
}
