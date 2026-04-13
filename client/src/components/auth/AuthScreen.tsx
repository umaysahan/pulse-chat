import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { api } from "../../services/api";

type Mode = "login" | "register" | "forgot" | "reset";

function getResetTokenFromURL(): string | null {
  const params = new URLSearchParams(window.location.search);
  return params.get("reset_token");
}

export function AuthScreen() {
  const { login, register } = useAuth();
  const { theme, toggle } = useTheme();

  const [mode, setMode] = useState<Mode>(() =>
    getResetTokenFromURL() ? "reset" : "login"
  );
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Clean URL after reading reset token
  useEffect(() => {
    if (getResetTokenFromURL()) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const resetToken = getResetTokenFromURL();

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
    setSuccess(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      if (mode === "login") {
        await login(username.trim(), password);
      } else if (mode === "register") {
        await register(username.trim(), password, email.trim(), displayName.trim() || undefined);
      } else if (mode === "forgot") {
        await api.forgotPassword(email.trim());
        setSuccess("If that email exists, a reset link has been sent. Check your inbox.");
      } else if (mode === "reset") {
        if (password !== confirmPassword) {
          setError("Passwords do not match");
          setBusy(false);
          return;
        }
        const token = resetToken ?? new URLSearchParams(window.location.search).get("reset_token") ?? "";
        await api.resetPassword(token, password);
        setSuccess("Password reset successful! You can now sign in.");
        setTimeout(() => switchMode("login"), 2000);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-screen">
      <button className="theme-toggle floating" onClick={toggle} title="Toggle theme">
        {theme === "dark" ? "\u2600" : "\u263E"}
      </button>

      <div className="auth-card">
        <div className="auth-brand">
          <div className="auth-logo" />
          <h1>Pulse</h1>
          <p className="auth-tag">Real-time chat that feels alive</p>
        </div>

        {(mode === "login" || mode === "register") && (
          <div className="auth-tabs">
            <button
              className={mode === "login" ? "active" : ""}
              onClick={() => switchMode("login")}
              type="button"
            >
              Sign in
            </button>
            <button
              className={mode === "register" ? "active" : ""}
              onClick={() => switchMode("register")}
              type="button"
            >
              Create account
            </button>
          </div>
        )}

        {mode === "forgot" && (
          <div className="auth-tabs">
            <button className="active" type="button">Reset password</button>
          </div>
        )}

        {mode === "reset" && (
          <div className="auth-tabs">
            <button className="active" type="button">New password</button>
          </div>
        )}

        <form className="auth-form" onSubmit={submit}>
          {mode === "login" && (
            <>
              <label>
                Username
                <input
                  autoFocus
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="alice"
                  required
                  minLength={2}
                  maxLength={32}
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder=""
                  required
                  minLength={6}
                  maxLength={128}
                />
              </label>
              <button
                type="button"
                className="link forgot-link"
                onClick={() => switchMode("forgot")}
              >
                Forgot password?
              </button>
            </>
          )}

          {mode === "register" && (
            <>
              <label>
                Username
                <input
                  autoFocus
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="alice"
                  required
                  minLength={2}
                  maxLength={32}
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alice@example.com"
                  required
                  maxLength={254}
                />
              </label>
              <label>
                Display name <span className="optional">(optional)</span>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Alice Cooper"
                  maxLength={64}
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder=""
                  required
                  minLength={6}
                  maxLength={128}
                />
              </label>
            </>
          )}

          {mode === "forgot" && (
            <label>
              Email
              <input
                autoFocus
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alice@example.com"
                required
                maxLength={254}
              />
            </label>
          )}

          {mode === "reset" && (
            <>
              <label>
                New password
                <input
                  autoFocus
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder=""
                  required
                  minLength={6}
                  maxLength={128}
                />
              </label>
              <label>
                Confirm password
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder=""
                  required
                  minLength={6}
                  maxLength={128}
                />
              </label>
            </>
          )}

          {error && <div className="form-error">{error}</div>}
          {success && <div className="form-success">{success}</div>}

          <button type="submit" className="btn-primary" disabled={busy}>
            {busy
              ? "\u2026"
              : mode === "login"
              ? "Sign in"
              : mode === "register"
              ? "Create account"
              : mode === "forgot"
              ? "Send reset link"
              : "Reset password"}
          </button>

          {(mode === "forgot" || mode === "reset") && (
            <button
              type="button"
              className="link back-link"
              onClick={() => switchMode("login")}
            >
              Back to sign in
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
