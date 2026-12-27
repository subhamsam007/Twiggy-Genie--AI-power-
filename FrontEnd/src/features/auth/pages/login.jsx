import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../components/hooks/useauth.js";
import "./auth.scss";

function SparkleIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2.5L14.3 9.2L21 11.5L14.3 13.8L12 20.5L9.7 13.8L3 11.5L9.7 9.2L12 2.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

function EyeIcon({ open }) {
  if (open) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M2.5 12S6.5 5.5 12 5.5 21.5 12 21.5 12 17.5 18.5 12 18.5 2.5 12 2.5 12Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3 3l18 18M10.6 10.7a2.5 2.5 0 0 0 3.5 3.5M9.9 5.9A9.7 9.7 0 0 1 12 5.5c5.5 0 9.5 6.5 9.5 6.5a16.4 16.4 0 0 1-3.1 3.9M6.2 6.6A16.5 16.5 0 0 0 2.5 12s4 6.5 9.5 6.5a9.4 9.4 0 0 0 3.7-.7"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const { user, loading, authActionLoading, handleLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  if (!loading && user) {
    return <Navigate to="/" replace />;
  }

  const validate = () => {
    const nextErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      nextErrors.email = "Email address is required.";
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      nextErrors.email = "Please enter a valid email address.";
    }

    if (!password) {
      nextErrors.password = "Password is required.";
    }

    return nextErrors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    const nextErrors = validate();
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    try {
      await handleLogin({ email: email.trim(), password });
      const redirectTo = location.state?.from?.pathname || "/";
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || "Unable to log in. Please check your credentials.");
    }
  };

  return (
    <div className="auth-page auth-page--login">
      <main className="auth-shell auth-shell--login">
        <div className="auth-split-grid auth-split-grid--login">
          <section className="auth-hero" aria-label="Twiggy Genie AI overview">
            <div className="auth-hero-inner">
              <Link to="/" className="auth-mascot-link" aria-label="Twiggy Genie AI home">
                <div className="auth-mascot-frame">
                  <img src="/favicon.svg" alt="Twiggy Genie mascot" />
                </div>
                <span className="auth-mascot-brand">Twiggy Genie AI</span>
              </Link>

              <h1 className="auth-hero-title">Welcome back</h1>

              <p className="auth-hero-subtitle">
                The AI-powered food assistant that respects your diet, allergies, and budget on
                every order.
              </p>

              <ul className="auth-feature-pills" aria-label="Key safety features">
                <li>
                  <SparkleIcon size={13} />
                  <span>Allergy-Safe</span>
                </li>
                <li>
                  <SparkleIcon size={13} />
                  <span>Diet-Verified</span>
                </li>
                <li>
                  <SparkleIcon size={13} />
                  <span>MCP Powered</span>
                </li>
              </ul>

              <div className="auth-quote-card" aria-hidden="true">
                <span className="auth-quote-label">Genie AI:</span>
                <p className="auth-quote-text">
                  &ldquo;Your diet profile, allergens, and budget are ready. Tell me what you are
                  craving and I will double-check every dish!&rdquo;
                </p>
              </div>
            </div>
          </section>

          <section className="auth-card auth-card--login" aria-labelledby="login-heading">
            <div className="auth-card-topbar">
              <Link to="/" className="auth-card-brand" aria-label="Twiggy Genie">
                <img src="/favicon.svg" alt="" />
                <span>Twiggy Genie</span>
              </Link>

              <p className="auth-switch-text auth-switch-text--inline">
                New to Twiggy?{" "}
                <Link to="/register" className="auth-switch-link">
                  Create an account
                </Link>
              </p>
            </div>

            <div className="auth-card-body">
              <h2 id="login-heading" className="auth-card-title">
                Log in to your account
              </h2>
              <p className="auth-card-subtitle">
                Access your saved diet profile, live cart, and AI-guided ordering.
              </p>

              {error && (
                <div className="auth-alert" role="alert" aria-live="polite">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
                    <path
                      d="M12 8v5m0 3.2v.1"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span>{error}</span>
                </div>
              )}

              <form className="auth-form" onSubmit={handleSubmit} noValidate>
                <div className="auth-field">
                  <label htmlFor="login-email">Email Address</label>
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      if (fieldErrors.email) {
                        setFieldErrors((prev) => ({ ...prev, email: "" }));
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
                    disabled={authActionLoading}
                  />
                  {fieldErrors.email && (
                    <span id="login-email-error" className="auth-field-error" role="alert">
                      {fieldErrors.email}
                    </span>
                  )}
                </div>

                <div className="auth-field">
                  <label htmlFor="login-password">Password</label>
                  <div className="auth-input-wrap">
                    <input
                      id="login-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        if (fieldErrors.password) {
                          setFieldErrors((prev) => ({ ...prev, password: "" }));
                        }
                      }}
                      aria-invalid={Boolean(fieldErrors.password)}
                      aria-describedby={fieldErrors.password ? "login-password-error" : undefined}
                      disabled={authActionLoading}
                    />
                    <button
                      type="button"
                      className="auth-eye-btn"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      disabled={authActionLoading}
                    >
                      <EyeIcon open={showPassword} />
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <span id="login-password-error" className="auth-field-error" role="alert">
                      {fieldErrors.password}
                    </span>
                  )}
                </div>

                <button
                  type="submit"
                  className="auth-submit-btn"
                  disabled={authActionLoading}
                >
                  {authActionLoading ? (
                    <>
                      <span className="auth-btn-spinner" aria-hidden="true" />
                      <span>Logging in...</span>
                    </>
                  ) : (
                    <span>Log in &amp; Start Ordering</span>
                  )}
                </button>
              </form>

              <p className="auth-switch-text">
                New to Twiggy?{" "}
                <Link to="/register" className="auth-switch-link">
                  Create an account
                </Link>
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
