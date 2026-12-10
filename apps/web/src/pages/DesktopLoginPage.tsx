import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { authClient, useSession } from "../auth/client.ts";
import { esCO } from "../locales/es-CO.ts";

// The desktop app generates `state` and checks it on the callback (CSRF guard).
const STATE_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

export function DesktopLoginPage() {
  const t = esCO.desktopLogin;
  const [params] = useSearchParams();
  const state = params.get("state") ?? "";
  const validState = STATE_PATTERN.test(state);
  const session = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const handedOff = useRef(false);

  async function handOff() {
    if (handedOff.current) return;
    handedOff.current = true;
    const { data, error: tokenError } = await authClient.oneTimeToken.generate();
    if (tokenError || !data) {
      handedOff.current = false;
      setError(t.handoffFailed);
      return;
    }
    window.location.href = `gestiaph://auth/callback?code=${encodeURIComponent(data.token)}&state=${encodeURIComponent(state)}`;
  }

  useEffect(() => {
    if (validState && session.data?.session) void handOff();
  }, [validState, session.data?.session]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const { error: signInError } = await authClient.signIn.email({ email, password });
    setBusy(false);
    if (signInError) setError(t.invalidCredentials);
  }

  if (!validState) {
    return (
      <section>
        <h1>{t.title}</h1>
        <p role="alert">{t.invalidRequest}</p>
      </section>
    );
  }

  if (session.data?.session) {
    return (
      <section>
        <h1>{t.title}</h1>
        <p>{t.handingOff}</p>
        {error && <p role="alert">{error}</p>}
      </section>
    );
  }

  return (
    <section>
      <h1>{t.title}</h1>
      <p>{t.lead}</p>
      <form onSubmit={onSubmit}>
        <label>
          {t.email}
          <input
            type="email"
            name="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          {t.password}
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button type="submit" disabled={busy}>
          {busy ? t.submitting : t.submit}
        </button>
        {error && <p role="alert">{error}</p>}
      </form>
    </section>
  );
}
