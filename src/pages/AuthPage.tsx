import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/ui/ToastContext";
import { backend } from "../services/backend";

export function AuthPage() {
  const { signIn, signUp, signInDemo, isCloudSupabase } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (mode === "login") {
        await signIn(email, password);
        showToast("Welcome back to MediaVault!");
        navigate("/");
      } else if (mode === "signup") {
        await signUp({ email, password, username, displayName });
        showToast("Account created! Welcome to MediaVault v2.");
        navigate("/");
      } else {
        await backend.requestPasswordReset(email);
        showToast("Password reset instructions sent!");
        setMode("login");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async (userId: string) => {
    setError("");
    setSubmitting(true);
    try {
      const prof = await signInDemo(userId);
      showToast(`Signed in as @${prof.username}`);
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo login failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: "480px", marginTop: "48px" }}>
      <div className="panel-card" style={{ borderTop: "4px solid var(--mv-accent)" }}>
        <div style={{ marginBottom: "20px", textAlign: "center" }}>
          <h2 style={{ fontSize: "24px", marginBottom: "6px" }}>
            {mode === "login"
              ? "Sign In to MediaVault"
              : mode === "signup"
                ? "Create Your MediaVault Account"
                : "Reset Password"}
          </h2>
          <p style={{ color: "var(--mv-text-muted)", fontSize: "13px" }}>
            {isCloudSupabase
              ? "Connected to Supabase Cloud Auth & Realtime PostgreSQL."
              : "Running in Local Cloud Sandbox Mode (add .env Supabase keys anytime)."}
          </p>
        </div>

        <div className="tab-bar" style={{ justifyContent: "center" }}>
          <button
            type="button"
            className={`tab-btn ${mode === "login" ? "active" : ""}`}
            onClick={() => {
              setMode("login");
              setError("");
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === "signup" ? "active" : ""}`}
            onClick={() => {
              setMode("signup");
              setError("");
            }}
          >
            Sign Up
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === "reset" ? "active" : ""}`}
            onClick={() => {
              setMode("reset");
              setError("");
            }}
          >
            Reset Password
          </button>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              padding: "10px 14px",
              marginBottom: "14px",
              borderRadius: "6px",
              background: "rgba(255, 71, 87, 0.14)",
              border: "1px solid rgba(255, 71, 87, 0.4)",
              color: "var(--mv-accent)",
              fontSize: "13px",
              fontWeight: 600,
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "grid", gap: "12px" }}>
          {mode === "signup" && (
            <>
              <input
                type="text"
                className="mv-input"
                placeholder="Unique @username (e.g. harry_cinema)"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
              <input
                type="text"
                className="mv-input"
                placeholder="Display Name (e.g. Harry)"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            </>
          )}

          <input
            type={mode === "login" && !isCloudSupabase ? "text" : "email"}
            className="mv-input"
            placeholder={
              mode === "login" && !isCloudSupabase
                ? "Email or @username"
                : "Email address"
            }
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          {mode !== "reset" && (
            <input
              type="password"
              className="mv-input"
              placeholder="Password (min 6 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          )}

          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting
              ? "Please wait..."
              : mode === "login"
                ? "Sign In"
                : mode === "signup"
                  ? "Create Account"
                  : "Send Reset Link"}
          </button>
        </form>

        {!isCloudSupabase && (
          <div
            style={{
              marginTop: "20px",
              paddingTop: "16px",
              borderTop: "1px solid var(--mv-border)",
              textAlign: "center",
            }}
          >
            <p
              style={{
                fontSize: "12px",
                color: "var(--mv-text-muted)",
                marginBottom: "10px",
              }}
            >
              Quick-explore with a pre-seeded Local Sandbox account:
            </p>
            <div style={{ display: "flex", gap: "8px", justifyContent: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => handleDemo("user-anya")}
              >
                @anya_forger
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => handleDemo("user-kenji")}
              >
                @kenji_cinema
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => handleDemo("user-sara")}
              >
                @sara_plays
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
