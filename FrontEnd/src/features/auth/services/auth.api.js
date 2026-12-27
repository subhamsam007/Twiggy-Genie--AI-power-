import { getAuthHeaders } from "./token.js";

const API_BASE_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: getAuthHeaders({
      "Content-Type": "application/json",
      ...options.headers,
    }),
  });

  let data = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    data = await response.json();
  }

  if (!response.ok) {
    let message = data?.error || "Something went wrong. Please try again.";

    if (Array.isArray(data?.details) && data.details.length > 0) {
      const detailMessages = data.details
        .map((item) => (typeof item === "string" ? item : item?.message))
        .filter(Boolean);

      if (detailMessages.length > 0) {
        message = detailMessages.join(" ");
      }
    }

    const error = new Error(message);
    error.status = response.status;
    error.details = data?.details ?? null;
    throw error;
  }

  return data;
}

export function registerUser({ email, password, name, address, city, diet, allergens, budget }) {
  return request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      email,
      password,
      name,
      address,
      city,
      diet,
      allergens,
      budget,
    }),
  });
}

export function loginUser({ email, password }) {
  return request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function logoutUser() {
  return request("/api/auth/logout", {
    method: "GET",
  });
}

export function getCurrentUser() {
  return request("/api/auth/get-me", {
    method: "GET",
  });
}
