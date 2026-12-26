const API_BASE_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

function toQueryString(params = {}) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      qs.set(key, String(value));
    }
  }
  const str = qs.toString();
  return str ? `?${str}` : "";
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  let data = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    data = await response.json();
  }

  if (!response.ok) {
    let message = data?.error || "Request failed. Please try again.";
    if (Array.isArray(data?.details) && data.details.length > 0) {
      const detailText = data.details
        .map((item) => (typeof item === "string" ? item : item?.message))
        .filter(Boolean)
        .join(" ");
      if (detailText) message = detailText;
    }
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }

  return data;
}

export function fetchRestaurants(params = {}) {
  return apiRequest(`/api/restaurants${toQueryString(params)}`);
}

export function fetchRestaurantMenu(restaurantId, params = {}) {
  return apiRequest(
    `/api/restaurants/${encodeURIComponent(restaurantId)}/menu${toQueryString(params)}`
  );
}

export function fetchDishes(params = {}) {
  return apiRequest(`/api/dishes${toQueryString(params)}`);
}

export function fetchCart() {
  return apiRequest("/api/cart");
}

export function addCartItemApi(dishId, quantity = 1) {
  return apiRequest("/api/cart/items", {
    method: "POST",
    body: JSON.stringify({ dishId, quantity }),
  });
}

export function updateCartItemApi(dishId, quantity) {
  return apiRequest(`/api/cart/items/${encodeURIComponent(dishId)}`, {
    method: "PATCH",
    body: JSON.stringify({ quantity }),
  });
}

export function removeCartItemApi(dishId) {
  return apiRequest(`/api/cart/items/${encodeURIComponent(dishId)}`, {
    method: "DELETE",
  });
}

export function clearCartApi() {
  return apiRequest("/api/cart", { method: "DELETE" });
}

export function fetchOrders() {
  return apiRequest("/api/orders");
}

export function previewOrderApi({ items } = {}) {
  return apiRequest("/api/orders/preview", {
    method: "POST",
    body: JSON.stringify({ items }),
  });
}

export function placeOrderApi({ confirmationId, confirmHighValue = false } = {}) {
  return apiRequest("/api/orders", {
    method: "POST",
    body: JSON.stringify({ confirmationId, confirmHighValue }),
  });
}

export function trackOrderApi(orderId) {
  return apiRequest(`/api/orders/${encodeURIComponent(orderId)}`);
}

export function cancelOrderApi(orderId) {
  return apiRequest(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
    method: "POST",
  });
}

export function updateUserProfileApi(updates) {
  return apiRequest("/api/users/me", {
    method: "PATCH",
    body: JSON.stringify(updates),
  });
}
export function sendChatMessageApi(message, history = []) {
  return apiRequest("/api/chat", {
    method: "POST",
    body: JSON.stringify({ message, history }),
  });
}
