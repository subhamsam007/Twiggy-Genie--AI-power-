import { useCallback, useEffect, useState } from "react";
import { AuthContext } from "./auth-context.js";
import { getCurrentUser, loginUser, logoutUser, registerUser } from "./services/auth.api.js";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authActionLoading, setAuthActionLoading] = useState(false);

  const refreshUser = useCallback(async () => {
    try {
      const data = await getCurrentUser();
      setUser(data?.user ?? null);
    } catch {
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
