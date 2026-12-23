import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../components/hooks/useauth.js";
import "./auth.scss";

function CarrotIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path
        d="M19.8 9.2c-1.2-1.2-3.2-1-4.8.4l-7.2 8.7c-.7.9-.6 2.1.2 2.8.7.6 1.8.6 2.6-.1l8.7-7.2c1.4-1.6 1.6-3.6.5-4.6Z"
        fill="#F97316"
      />
      <path
        d="M19 5.8c-.9.5-1.4 1.6-1.2 2.7m3.8-.3c-.7.8-1.7 1.2-2.8 1m4.6 2c-1 .4-2.1.2-2.9-.7"
        stroke="#16A34A"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SparkleIcon({ size = 16, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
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
      <header className="auth-topbar">
        <Link to="/" className="auth-brand-link" aria-label="Twiggy home">
          <CarrotIcon size={22} />
          <span>Twiggy</span>
        </Link>
      </header>

      <main className="auth-login-main">
        <div className="auth-login-shell">
          <Link to="/" className="auth-back-link">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M19 12H5m0 0l6-6m-6 6l6 6"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Back to home</span>
          </Link>

          <div className="auth-login-grid">
            <section className="auth-hero auth-hero--login" aria-label="Twiggy Genie AI overview">
              <svg
                className="auth-hero-doodles"
                viewBox="0 0 420 560"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M270 -20c45 70 105 110 180 120"
                  stroke="rgba(249,115,22,0.22)"
                  strokeWidth="1.5"
                />
                <path
                  d="M-30 430c85 10 155 60 200 150"
                  stroke="rgba(249,115,22,0.18)"
                  strokeWidth="1.5"
                />
                {/* Top-left sparkle */}
                <path
                  d="M66 96l5 14 14 5-14 5-5 14-5-14-14-5 14-5 5-14Z"
                  stroke="#F97316"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                {/* Bottom-right sparkle */}
                <path
                  d="M352 468l5 15 15 5-15 5-5 15-5-15-15-5 15-5 5-15Z"
                  stroke="#F97316"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                {/* Pizza doodle */}
                <g transform="translate(300 44) rotate(16)" opacity="0.45">
                  <path
                    d="M0 0L24 44L46 12C34 2 16 -2 0 0Z"
                    stroke="#FFFFFF"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                  <circle cx="19" cy="17" r="2.2" fill="#FFFFFF" />
                  <circle cx="29" cy="15" r="2" fill="#FFFFFF" />
                  <circle cx="23" cy="28" r="2" fill="#FFFFFF" />
                </g>
                {/* Bowl doodle */}
                <g transform="translate(356 128)" opacity="0.38">
                  <path
                    d="M2 20h34c0 9-7.5 16-17 16S2 29 2 20Z"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  <path
                    d="M11 13c0-3 3-3 3-6m8 6c0-3 3-3 3-6m6 6c0-3 2-3 2-6"
                    stroke="#FFFFFF"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </g>
                {/* Bread doodle */}
                <g transform="translate(26 420) rotate(-20)" opacity="0.32">
                  <rect x="0" y="0" width="38" height="20" rx="10" stroke="#FFFFFF" strokeWidth="1.6" />
                  <path d="M10 3l6 14M20 2l6 15M30 4l4 11" stroke="#FFFFFF" strokeWidth="1.4" />
                </g>
                {/* Rice bowl doodle */}
                <g transform="translate(88 470)" opacity="0.34">
                  <path d="M2 18h32c-1 9-7 15-16 15S3 27 2 18Z" stroke="#FFFFFF" strokeWidth="1.5" />
                  <path d="M6 18c2-8 22-8 24 0" stroke="#FFFFFF" strokeWidth="1.5" />
                </g>
              </svg>

              <div className="auth-hero-inner auth-hero-inner--center">
                <span className="auth-ai-pill">
                  <SparkleIcon size={14} className="auth-ai-pill-icon" />
                  <span>Twiggy Genie AI</span>
                </span>

                <h1 className="auth-hero-title">
                  Crave it. Say it.
                  <br />
                  Ordered safely.
                </h1>

                <p className="auth-hero-subtitle">
                  Your AI assistant for personalized, allergy-safe food ordering.
                </p>

                <div className="auth-prompt-card" aria-hidden="true">
                  <div className="auth-prompt-row">
                    <p className="auth-prompt-text">
                      Order spicy veg under ₹300,
                      <br />
                      no peanuts
                    </p>
                    <span className="auth-verified-chip">Diet Verified</span>
                  </div>
                  <div className="auth-prompt-status">
                    <span className="auth-status-ring" />
                    <span>Searching 6 cities...</span>
                  </div>
                </div>
              </div>
            </section>

            <section className="auth-card auth-card--login" aria-labelledby="login-heading">
              <div className="auth-card-logo">
                <CarrotIcon size={28} />
              </div>

              <h2 id="login-heading" className="auth-card-title auth-card-title--center">
                Welcome back
              </h2>
              <p className="auth-card-subtitle auth-card-subtitle--center">
                Log in to access your diet profile and Genie assistant.
              </p>

              {error && (
                <div className="auth-alert" role="alert" aria-live="polite">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
                    <path d="M12 8v5m0 3.2v.1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                  <span>{error}</span>
                </div>
              )}

              <form className="auth-form" onSubmit={handleSubmit} noValidate>
                <div className="auth-field">
                  <label htmlFor="login-email">Email address</label>
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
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
                    <>
                      <span>Log in</span>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M5 12h14m0 0l-5-5m5 5l-5 5"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </>
                  )}
                </button>
              </form>

              <p className="auth-switch-text">
                New to Twiggy?{" "}
                <Link to="/register" className="auth-switch-link">
                  Create an account
                </Link>
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
