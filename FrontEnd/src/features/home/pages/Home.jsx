import { useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/components/hooks/useauth.js";

function CarrotIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 28 28" fill="none" aria-hidden="true">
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

const DIET_LABELS = {
  veg: "Veg",
  jain: "Jain",
  eggetarian: "Eggetarian",
  nonveg: "Non-Veg",
};

export default function Home() {
  const { user, authActionLoading, handleLogout } = useAuth();
  const navigate = useNavigate();

  const onLogout = async () => {
    await handleLogout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="home-shell">
      <header className="home-header">
        <span className="home-brand">
          <CarrotIcon />
          <span>Twiggy</span>
        </span>
        <button
          type="button"
          className="home-logout-btn"
          onClick={onLogout}
          disabled={authActionLoading}
        >
          {authActionLoading ? "Logging out..." : "Log out"}
        </button>
      </header>

      <main className="home-content">
        <section className="home-card">
          <h1>Welcome, {user?.name || "there"}</h1>
          <p>Your Twiggy Genie AI diet profile is active and ready for safe ordering.</p>

          <div className="home-profile-grid">
            <div className="home-profile-item">
              <span className="home-profile-label">Email</span>
              <span className="home-profile-value">{user?.email}</span>
            </div>
            <div className="home-profile-item">
              <span className="home-profile-label">City</span>
              <span className="home-profile-value">{user?.city}</span>
            </div>
            <div className="home-profile-item">
              <span className="home-profile-label">Diet Preference</span>
              <span className="home-profile-value">
                {DIET_LABELS[user?.diet] ?? user?.diet}
              </span>
            </div>
            <div className="home-profile-item">
              <span className="home-profile-label">Default Budget</span>
              <span className="home-profile-value">₹{user?.budget}</span>
            </div>
            <div className="home-profile-item">
              <span className="home-profile-label">Allergens</span>
              <span className="home-profile-value">
                {user?.allergens?.length > 0 ? user.allergens.join(", ") : "None"}
              </span>
            </div>
            <div className="home-profile-item">
              <span className="home-profile-label">Delivery Address</span>
              <span className="home-profile-value">{user?.address}</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
