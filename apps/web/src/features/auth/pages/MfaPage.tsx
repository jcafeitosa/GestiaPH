import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { authClient } from "@/auth/client.ts";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Input } from "@/ui/input.tsx";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/ui/input-otp.tsx";
import { safeNext } from "../safe-next.ts";
import { normalizeBackupCode } from "../sign-in-outcome.ts";
import { authStrings } from "../strings.ts";

const t = authStrings.mfa;
const CODE_LENGTH = 6;

export default function MfaPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const session = authClient.useSession();

  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useBackup, setUseBackup] = useState(false);
  const [backupCode, setBackupCode] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!useBackup && code.length !== CODE_LENGTH) return;
    if (useBackup && !backupCode.trim()) return;
    setError(null);
    setPending(true);
    try {
      const { error: authError } = useBackup
        ? await authClient.twoFactor.verifyBackupCode({ code: normalizeBackupCode(backupCode) })
        : await authClient.twoFactor.verifyTotp({ code });
      if (authError) {
        setError(t.error);
        setCode("");
        setBackupCode("");
        return;
      }
      await session.refetch();
      navigate(next, { replace: true });
    } catch {
      setError(t.error);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-6">
      <header className="grid gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
        <p className="text-sm text-muted-foreground">{t.subtitle}</p>
      </header>

      <form className="grid gap-4" onSubmit={onSubmit} noValidate>
        {useBackup ? (
          <div className="grid gap-2">
            <label htmlFor="mfa-backup-code" className="text-sm font-medium">
              {t.backupLabel}
            </label>
            <Input
              id="mfa-backup-code"
              autoComplete="one-time-code"
              autoCapitalize="characters"
              spellCheck={false}
              autoFocus
              value={backupCode}
              onChange={(e) => setBackupCode(e.target.value)}
              disabled={pending}
            />
          </div>
        ) : (
          <div className="grid gap-2">
            <span id="mfa-code-label" className="text-sm font-medium">
              {t.label}
            </span>
            <InputOTP
              maxLength={CODE_LENGTH}
              value={code}
              onChange={setCode}
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              aria-labelledby="mfa-code-label"
              disabled={pending}
            >
              <InputOTPGroup>
                {Array.from({ length: CODE_LENGTH }, (_, i) => (
                  <InputOTPSlot key={i} index={i} className="size-11 text-base" />
                ))}
              </InputOTPGroup>
            </InputOTP>
          </div>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <SubmitButton
          pending={pending}
          done={false}
          pendingLabel={t.pending}
          doneLabel={t.submit}
          disabled={pending || (useBackup ? !backupCode.trim() : code.length !== CODE_LENGTH)}
        >
          {t.submit}
        </SubmitButton>
      </form>

      <button
        type="button"
        className="inline-flex min-h-11 items-center justify-start text-sm text-primary underline-offset-4 hover:underline"
        onClick={() => {
          setUseBackup((v) => !v);
          setError(null);
        }}
      >
        {useBackup ? t.useApp : t.useBackup}
      </button>

      <nav className="text-sm">
        <Link to="/entrar" className="inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline">
          {t.goSignIn}
        </Link>
      </nav>
    </div>
  );
}
