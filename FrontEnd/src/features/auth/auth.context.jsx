import { useCallback, useEffect, useState } from "react";
import { AuthContext } from "./auth-context.js";
import { getCurrentUser, loginUser, logoutUser, registerUser } from "./services/auth.api.js";
import { clearStoredToken, setStoredToken } from "./services/token.js";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authActionLoading, setAuthActionLoading] = useState(false);

  const refreshUser = useCallback(async () => {
    try {
      const data = await getCurrentUser();
      setUser(data?.user ?? null);
    } catch (err) {
      if (err?.status === 401) {
        clearStoredToken();
      }
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const handleLogin = useCallback(async (credentials) => {
    setAuthActionLoading(true);
    try {
      const data = await loginUser(credentials);
      if (data?.token) {
        setStoredToken(data.token);
      }
      setUser(data?.user ?? null);
      return data;
    } finally {
      setAuthActionLoading(false);
    }
  }, []);

  const handleRegister = useCallback(async (payload) => {
    setAuthActionLoading(true);
    try {
      const data = await registerUser(payload);
      if (data?.token) {
        setStoredToken(data.token);
      }
      setUser(data?.user ?? null);
      return data;
    } finally {
      setAuthActionLoading(false);
    }
  }, []);

  const handleLogout = useCallback(async () => {
    setAuthActionLoading(true);
    try {
      await logoutUser();
    } finally {
      clearStoredToken();
      setUser(null);
      setAuthActionLoading(false);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authActionLoading,
        handleLogin,
        handleRegister,
        handleLogout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
