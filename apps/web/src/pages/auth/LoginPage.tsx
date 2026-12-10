import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authClient } from "../../auth/client.ts";
import { esCO } from "../../locales/es-CO.ts";
import { Button } from "../../ui/button.tsx";
import { Input } from "../../ui/input.tsx";
import { Label } from "../../ui/label.tsx";
import { AuthPage } from "./AuthPage.tsx";

export function LoginPage() {
  const t = esCO.auth;
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const { error: authError } = await authClient.signIn.email({
      email: email.trim(),
      password,
    });
    setPending(false);
    if (authError) {
      // Better Auth returns 403 when requireEmailVerification blocks an unverified account.
      setError(authError.status === 403 ? t.signInUnverified : t.signInError);
      return;
    }
    setPassword("");
    navigate("/", { replace: true });
  }

  return (
    <AuthPage title={t.signIn}>
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <div className="auth-field">
          <Label htmlFor="login-email">{t.email}</Label>
          <Input
            id="login-email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={error ? true : undefined}
          />
        </div>
        <div className="auth-field">
          <Label htmlFor="login-password">{t.password}</Label>
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={error ? true : undefined}
          />
        </div>
        <Button type="submit" disabled={pending}>
          {t.signInSubmit}
        </Button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="meta">
        <Link to="/cadastro">{t.goSignUp}</Link>
      </p>
    </AuthPage>
  );
}
