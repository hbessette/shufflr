import useLoginForm from "../hooks/useLoginForm.ts";
import "./Login.css";
import { useState } from "react";
import { type AuthContext } from "../contexts/LoginContext.ts";
import { Eye, EyeOff, Spade } from "lucide-react";

interface LoginProps {
  setAuth: (s: AuthContext | null) => void;
}

/**
 * Renders a login form with username and password inputs, password visibility toggle,
 * and error handling.
 */
export default function Login({ setAuth }: LoginProps) {
  const { mode, username, password, confirm, err, handleInputChange, handleSubmit, toggleMode } =
    useLoginForm(setAuth);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="login-page">
      <div className="login-brand">
        <Spade size={32} className="login-brand-icon" />
        <span className="login-brand-name">Shufflr</span>
      </div>

      <form className="login-form" onSubmit={(e) => handleSubmit(e)}>
        <div className="login-form-header">
          <h2 className="login-form-title">
            {mode === "signup" ? "Create an account" : "Welcome back"}
          </h2>
          <p className="login-form-subtitle">
            {mode === "signup" ? "Sign up to start playing" : "Log in to continue to Shufflr"}
          </p>
        </div>

        <div className="login-fields">
          <div className="login-field">
            <label className="login-label" htmlFor="login-username">
              Username
            </label>
            <input
              id="login-username"
              type="text"
              value={username}
              onChange={(e) => handleInputChange(e, "username")}
              placeholder="Enter your username"
              aria-label="Username"
              className="login-input"
              autoComplete="username"
            />
          </div>

          <div className="login-field">
            <label className="login-label" htmlFor="login-password">
              Password
            </label>
            <div className="login-input-wrap">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => handleInputChange(e, "password")}
                placeholder="Enter your password"
                aria-label="Password"
                className="login-input"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
              />
              <button
                type="button"
                className="login-eye-btn"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {mode === "signup" && (
            <div className="login-field">
              <label className="login-label" htmlFor="login-confirm">
                Confirm Password
              </label>
              <div className="login-input-wrap">
                <input
                  id="login-confirm"
                  type={showPassword ? "text" : "password"}
                  value={confirm}
                  onChange={(e) => handleInputChange(e, "confirm")}
                  placeholder="Re-enter your password"
                  aria-label="Confirm Password"
                  className="login-input"
                  autoComplete="new-password"
                />
              </div>
            </div>
          )}
        </div>

        {err && <p className="login-error">{err}</p>}

        <button type="submit" className="login-submit">
          {mode === "signup" ? "Sign Up" : "Log In"}
        </button>

        <div className="login-toggle">
          {mode === "signup" ? "Already have an account?" : "Don't have an account?"}
          <button type="button" className="login-toggle-btn" onClick={() => toggleMode()}>
            {mode === "signup" ? "Log in" : "Sign up"}
          </button>
        </div>
      </form>

      <p className="login-disclaimer">
        Shufflr stores passwords in cleartext — don&apos;t reuse a real password here.
      </p>
    </div>
  );
}
