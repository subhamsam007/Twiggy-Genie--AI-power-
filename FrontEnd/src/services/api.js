import { getAuthHeaders } from "../features/auth/services/token.js";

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

/**
 * G1: Real SSE streaming client for POST /api/chat/stream.
 * Fires onEvent({ type: "status" | "tool_start" | "tool_result" | "token" | "done" | "error", data }).
 */
export async function streamChatMessageApi(message, history = [], onEvent = () => {}) {
  const response = await fetch(`${API_BASE_URL}/api/chat/stream`, {
    method: "POST",
    credentials: "include",
    headers: getAuthHeaders({
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    }),
    body: JSON.stringify({ message, history }),
  });

  if (!response.ok || !response.body) {
    let errText = "Streaming request failed.";
    try {
      const json = await response.json();
      if (json?.error) errText = json.error;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(errText);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let donePayload = null;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split("\n\n");
    buffer = frames.pop() ?? "";

    for (const frame of frames) {
      const lines = frame.split("\n");
      let eventType = "message";
      const dataLines = [];

      for (const line of lines) {
        if (line.startsWith("event:")) {
          eventType = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          dataLines.push(line.slice(5).trim());
        }
      }

      if (dataLines.length === 0) continue;
      let parsed = null;
      try {
        parsed = JSON.parse(dataLines.join("\n"));
      } catch {
        parsed = { raw: dataLines.join("\n") };
      }

      if (eventType === "error") {
        throw new Error(parsed?.error || "Streaming error");
      }
      if (eventType === "done") {
        donePayload = parsed;
      }

      onEvent({ type: eventType, data: parsed });
    }
  }

  return donePayload;
}

export function fetchChatHistoryApi() {
  return apiRequest("/api/chat/history");
}

export function clearChatHistoryApi() {
  return apiRequest("/api/chat/history", { method: "DELETE" });
}

export function updateChatPreviewStatusApi(confirmationId, status) {
  return apiRequest(`/api/chat/preview/${encodeURIComponent(confirmationId)}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

/**
 * G3: Real SSE stream pushing live order status updates into Genie Chat.
 */
export function streamOrderTrackingApi(orderId, onUpdate, onDone) {
  const controller = new AbortController();

  (async () => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/orders/${encodeURIComponent(orderId)}/stream`,
        {
          method: "GET",
          credentials: "include",
          headers: getAuthHeaders({ Accept: "text/event-stream" }),
          signal: controller.signal,
        }
      );

      if (!response.ok || !response.body) return;
      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          const lines = frame.split("\n");
          let eventType = "message";
          const dataLines = [];

          for (const line of lines) {
            if (line.startsWith("event:")) eventType = line.slice(6).trim();
            else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
          }
          if (dataLines.length === 0) continue;

          try {
            const parsed = JSON.parse(dataLines.join("\n"));
            if (eventType === "order_update") onUpdate?.(parsed);
            if (eventType === "done") onDone?.(parsed);
          } catch {
            // ignore malformed SSE chunk
          }
        }
      }
    } catch (err) {
      if (err?.name !== "AbortError") {
        console.error("Order stream error:", err);
      }
    }
  })();

  return () => controller.abort();
}

// Bonus features: Time-of-day + weather context & shareable group orders
export function fetchContextSuggestionApi(city) {
  return apiRequest(`/api/context${toQueryString({ city })}`);
}

export function fetchGroupOrdersApi() {
  return apiRequest("/api/group-orders");
}

export function createGroupOrderApi({ restaurantId, title }) {
  return apiRequest("/api/group-orders", {
    method: "POST",
    body: JSON.stringify({ restaurantId, title }),
  });
}

export function fetchGroupOrderApi(code) {
  return apiRequest(`/api/group-orders/${encodeURIComponent(code)}`);
}

export function addGroupOrderItemApi(code, { memberName, dishId, quantity = 1 }) {
  return apiRequest(`/api/group-orders/${encodeURIComponent(code)}/items`, {
    method: "POST",
    body: JSON.stringify({ memberName, dishId, quantity }),
  });
}

export function removeGroupOrderItemApi(code, itemId) {
  return apiRequest(
    `/api/group-orders/${encodeURIComponent(code)}/items/${encodeURIComponent(itemId)}`,
    { method: "DELETE" }
  );
}

export function syncGroupOrderToCartApi(code) {
  return apiRequest(`/api/group-orders/${encodeURIComponent(code)}/sync-to-cart`, {
    method: "POST",
    body: JSON.stringify({ skipFlagged: true }),
  });
}
