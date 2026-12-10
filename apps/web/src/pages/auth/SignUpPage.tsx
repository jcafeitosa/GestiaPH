import { useState } from "react";
import { Link } from "react-router-dom";
import { authClient } from "../../auth/client.ts";
import { esCO } from "../../locales/es-CO.ts";
import { Button } from "../../ui/button.tsx";
import { Input } from "../../ui/input.tsx";
import { Label } from "../../ui/label.tsx";
import { AuthPage } from "./AuthPage.tsx";

export function SignUpPage() {
  const t = esCO.auth;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const { error: authError } = await authClient.signUp.email({
      name: name.trim(),
      email: email.trim(),
      password,
    });
    setPending(false);
    if (authError) {
      setError(t.signUpError);
      return;
    }
    setPassword("");
    setDone(true);
  }

  if (done) {
    return (
      <AuthPage title={t.signUp}>
        <p role="status">{t.signUpDone}</p>
        <p className="meta">
          <Link to="/entrar">{t.goSignIn}</Link>
        </p>
      </AuthPage>
    );
  }

  return (
    <AuthPage title={t.signUp}>
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <div className="auth-field">
          <Label htmlFor="signup-name">{t.name}</Label>
          <Input
            id="signup-name"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="auth-field">
          <Label htmlFor="signup-email">{t.email}</Label>
          <Input
            id="signup-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="auth-field">
          <Label htmlFor="signup-password">{t.password}</Label>
          <Input
            id="signup-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            aria-describedby="signup-password-hint"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <p id="signup-password-hint" className="meta">
            {t.passwordHint}
          </p>
        </div>
        <Button type="submit" disabled={pending}>
          {t.signUpSubmit}
        </Button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="meta">
        <Link to="/entrar">{t.goSignIn}</Link>
      </p>
    </AuthPage>
  );
}
