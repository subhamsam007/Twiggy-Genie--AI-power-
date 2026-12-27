import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../components/hooks/useauth.js";
import "./auth.scss";

const CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
];

const DIET_OPTIONS = [
  { value: "veg", label: "Veg" },
  { value: "jain", label: "Jain" },
  { value: "eggetarian", label: "Eggetarian" },
  { value: "nonveg", label: "Non-Veg" },
];

const ALLERGEN_OPTIONS = [
  { value: "peanuts", label: "Peanuts" },
  { value: "tree nuts", label: "Tree Nuts" },
  { value: "dairy", label: "Dairy" },
  { value: "gluten", label: "Gluten" },
  { value: "soy", label: "Soy" },
  { value: "shellfish", label: "Shellfish" },
  { value: "none", label: "None" },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function SparkleIcon({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2.5L14.3 9.2L21 11.5L14.3 13.8L12 20.5L9.7 13.8L3 11.5L9.7 9.2L12 2.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

function LeafIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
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

function PinIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export default function Register() {
  const { user, loading, authActionLoading, handleRegister } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    city: "Bengaluru",
    address: "",
    diet: "veg",
    allergens: [],
    budget: "500",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  if (!loading && user) {
    return <Navigate to="/" replace />;
  }

  const updateField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const toggleAllergen = (value) => {
    setFormData((prev) => {
      if (value === "none") {
        const hasNone = prev.allergens.includes("none");
        return { ...prev, allergens: hasNone ? [] : ["none"] };
      }
      const withoutNone = prev.allergens.filter((item) => item !== "none");
      const exists = withoutNone.includes(value);
      return {
        ...prev,
        allergens: exists
          ? withoutNone.filter((item) => item !== value)
          : [...withoutNone, value],
      };
    });
  };

  const validate = () => {
    const nextErrors = {};

    if (!formData.name.trim()) {
      nextErrors.name = "Full name is required.";
    }

    const trimmedEmail = formData.email.trim();
    if (!trimmedEmail) {
      nextErrors.email = "Email address is required.";
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      nextErrors.email = "Please enter a valid email address.";
    }

    if (!formData.password) {
      nextErrors.password = "Password is required.";
    } else if (formData.password.length < 6) {
      nextErrors.password = "Password must be at least 6 characters.";
    }

    if (!formData.city.trim()) {
      nextErrors.city = "Please select your city.";
    }

    if (!formData.address.trim()) {
      nextErrors.address = "Delivery address is required.";
    }

    const numericBudget = Number(formData.budget);
    if (!formData.budget || !Number.isFinite(numericBudget) || numericBudget <= 0) {
      nextErrors.budget = "Budget must be greater than ₹0.";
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

    const selectedAllergens = formData.allergens.filter((item) => item !== "none");

    try {
      await handleRegister({
        name: formData.name.trim(),
        email: formData.email.trim(),
        password: formData.password,
        city: formData.city.trim(),
        address: formData.address.trim(),
        diet: formData.diet,
        allergens: selectedAllergens,
        budget: Number(formData.budget),
      });
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to create your account. Please try again.");
    }
  };

  return (
    <div className="auth-page auth-page--register">
      <main className="auth-shell">
        <div className="auth-split-grid">
          <section className="auth-hero" aria-label="Twiggy Genie AI features">
            <div className="auth-hero-inner">
              <Link to="/" className="auth-mascot-link" aria-label="Twiggy Genie AI home">
                <div className="auth-mascot-frame">
                  <img src="/favicon.svg" alt="Twiggy Genie mascot" />
                </div>
                <span className="auth-mascot-brand">Twiggy Genie AI</span>
              </Link>

              <h1 className="auth-hero-title">Join Twiggy Genie</h1>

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
                  &ldquo;I&rsquo;ll double-check every restaurant for your diet, allergens, and
                  budget. Let&rsquo;s get started!&rdquo;
                </p>
              </div>
            </div>
          </section>

          <section className="auth-card" aria-labelledby="register-heading">
            <div className="auth-card-topbar">
              <Link to="/" className="auth-card-brand" aria-label="Twiggy Genie">
                <img src="/favicon.svg" alt="" />
                <span>Twiggy Genie</span>
              </Link>

              <p className="auth-switch-text auth-switch-text--inline">
                Already have an account?{" "}
                <Link to="/login" className="auth-switch-link">
                  Log in
                </Link>
              </p>
            </div>

            <div className="auth-card-body">
              <h2 id="register-heading" className="auth-card-title">
                Create your Twiggy account
              </h2>
              <p className="auth-card-subtitle">
                Set up your dietary profile and budget for AI-guided ordering.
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

              <form className="auth-form auth-form--register" onSubmit={handleSubmit} noValidate>
                <div className="auth-form-row">
                  <div className="auth-field">
                    <label htmlFor="register-name">Full Name</label>
                    <input
                      id="register-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      placeholder="Enter full name"
                      value={formData.name}
                      onChange={(event) => updateField("name", event.target.value)}
                      aria-invalid={Boolean(fieldErrors.name)}
                      aria-describedby={fieldErrors.name ? "register-name-error" : undefined}
                      disabled={authActionLoading}
                    />
                    {fieldErrors.name && (
                      <span id="register-name-error" className="auth-field-error" role="alert">
                        {fieldErrors.name}
                      </span>
                    )}
                  </div>

                  <div className="auth-field">
                    <label htmlFor="register-email">Email Address</label>
                    <input
                      id="register-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@example.com"
                      value={formData.email}
                      onChange={(event) => updateField("email", event.target.value)}
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={fieldErrors.email ? "register-email-error" : undefined}
                      disabled={authActionLoading}
                    />
                    {fieldErrors.email && (
                      <span id="register-email-error" className="auth-field-error" role="alert">
                        {fieldErrors.email}
                      </span>
                    )}
                  </div>
                </div>

                <div className="auth-form-row">
                  <div className="auth-field">
                    <label htmlFor="register-password">Password</label>
                    <div className="auth-input-wrap">
                      <input
                        id="register-password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Minimum 6 characters"
                        value={formData.password}
                        onChange={(event) => updateField("password", event.target.value)}
                        aria-invalid={Boolean(fieldErrors.password)}
                        aria-describedby={
                          fieldErrors.password ? "register-password-error" : undefined
                        }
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
                      <span id="register-password-error" className="auth-field-error" role="alert">
                        {fieldErrors.password}
                      </span>
                    )}
                  </div>

                  <div className="auth-field">
                    <label htmlFor="register-city">City</label>
                    <div className="auth-select-wrap">
                      <span className="auth-select-icon" aria-hidden="true">
                        <PinIcon />
                      </span>
                      <select
                        id="register-city"
                        name="city"
                        value={formData.city}
                        onChange={(event) => updateField("city", event.target.value)}
                        aria-invalid={Boolean(fieldErrors.city)}
                        aria-describedby={fieldErrors.city ? "register-city-error" : undefined}
                        disabled={authActionLoading}
                      >
                        {CITIES.map((city) => (
                          <option key={city} value={city}>
                            {city}
                          </option>
                        ))}
                      </select>
                      <span className="auth-select-chevron" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                          <path
                            d="M6 9l6 6 6-6"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                    </div>
                    {fieldErrors.city && (
                      <span id="register-city-error" className="auth-field-error" role="alert">
                        {fieldErrors.city}
                      </span>
                    )}
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="register-address">Delivery Address</label>
                  <input
                    id="register-address"
                    name="address"
                    type="text"
                    autoComplete="street-address"
                    placeholder="Apartment, street, area, landmark"
                    value={formData.address}
                    onChange={(event) => updateField("address", event.target.value)}
                    aria-invalid={Boolean(fieldErrors.address)}
                    aria-describedby={fieldErrors.address ? "register-address-error" : undefined}
                    disabled={authActionLoading}
                  />
                  {fieldErrors.address && (
                    <span id="register-address-error" className="auth-field-error" role="alert">
                      {fieldErrors.address}
                    </span>
                  )}
                </div>

                <fieldset className="auth-fieldset" disabled={authActionLoading}>
                  <legend>Diet Preference</legend>
                  <div className="auth-chip-group">
                    {DIET_OPTIONS.map((option) => {
                      const selected = formData.diet === option.value;
                      return (
                        <label
                          key={option.value}
                          className={`auth-chip${selected ? " is-selected" : ""}`}
                        >
                          <input
                            type="radio"
                            name="diet"
                            value={option.value}
                            checked={selected}
                            onChange={() => updateField("diet", option.value)}
                          />
                          {option.value === "veg" && (
                            <span className="auth-chip-icon">
                              <LeafIcon size={14} />
                            </span>
                          )}
                          <span>{option.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <fieldset className="auth-fieldset" disabled={authActionLoading}>
                  <legend>Allergens (Select all that apply)</legend>
                  <div className="auth-chip-group">
                    {ALLERGEN_OPTIONS.map((option) => {
                      const checked = formData.allergens.includes(option.value);
                      return (
                        <label
                          key={option.value}
                          className={`auth-chip${checked ? " is-selected-orange" : ""}`}
                        >
                          <input
                            type="checkbox"
                            name="allergens"
                            value={option.value}
                            checked={checked}
                            onChange={() => toggleAllergen(option.value)}
                          />
                          <span>{option.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <div className="auth-field">
                  <label htmlFor="register-budget">Default Budget (Per Order)</label>
                  <div className="auth-currency-wrap">
                    <span className="auth-currency-prefix" aria-hidden="true">
                      ₹
                    </span>
                    <input
                      id="register-budget"
                      name="budget"
                      type="number"
                      min="1"
                      step="any"
                      inputMode="decimal"
                      placeholder="500"
                      value={formData.budget}
                      onChange={(event) => updateField("budget", event.target.value)}
                      aria-invalid={Boolean(fieldErrors.budget)}
                      aria-describedby={
                        fieldErrors.budget ? "register-budget-error" : "register-budget-help"
                      }
                      disabled={authActionLoading}
                    />
                  </div>
                  {fieldErrors.budget ? (
                    <span id="register-budget-error" className="auth-field-error" role="alert">
                      {fieldErrors.budget}
                    </span>
                  ) : (
                    <span id="register-budget-help" className="auth-field-help">
                      Genie asks for confirmation if an order exceeds this limit.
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
                      <span>Creating account...</span>
                    </>
                  ) : (
                    <span>Create Account &amp; Start Ordering</span>
                  )}
                </button>
              </form>

              <p className="auth-switch-text">
                Already have an account?{" "}
                <Link to="/login" className="auth-switch-link">
                  Log in
                </Link>
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
