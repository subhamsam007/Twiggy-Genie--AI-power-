import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./hooks/useauth.js";

export default function Protected({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="app-loading-screen" role="status" aria-live="polite">
        <span className="app-spinner" aria-hidden="true" />
        <span>Checking your session...</span>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
}
