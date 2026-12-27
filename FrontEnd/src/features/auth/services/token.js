const TOKEN_STORAGE_KEY = "twiggy_auth_token";

export function getStoredToken() {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function setStoredToken(token) {
  try {
    if (typeof token === "string" && token.trim()) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token.trim());
    }
  } catch {
    // ignore storage errors (e.g. restricted webview)
  }
}

export function clearStoredToken() {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getAuthHeaders(extraHeaders = {}) {
  const token = getStoredToken();
  if (!token) return { ...extraHeaders };
  return {
    Authorization: `Bearer ${token}`,
    ...extraHeaders,
  };
}
