import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { initialChatMessages, normalizeAllergen } from "../data/mockData.js";
import { useAuth } from "../features/auth/components/hooks/useauth.js";
import {
  addCartItemApi,
  cancelOrderApi,
  clearCartApi,
  clearChatHistoryApi,
  fetchCart,
  fetchChatHistoryApi,
  fetchOrders,
  placeOrderApi,
  previewOrderApi,
  removeCartItemApi,
  updateCartItemApi,
  updateChatPreviewStatusApi,
  updateUserProfileApi,
} from "../services/api.js";

const AppContext = createContext(null);

export function evaluateGuardrails(cartItems, profile) {
  const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const blockedAllergens = (profile.allergens ?? []).map(normalizeAllergen).filter(Boolean);

  const flaggedAllergens = [];
  const dietViolations = [];

  const userDiet = (profile.diet ?? "veg").toLowerCase();

  for (const item of cartItems) {
    const itemAllergens = (item.allergens ?? []).map(normalizeAllergen).filter(Boolean);
    for (const allergen of itemAllergens) {
      if (blockedAllergens.includes(allergen)) {
        flaggedAllergens.push({ itemName: item.name, allergen });
      }
    }

    const vegType = (item.vegType ?? item.veg_type ?? "veg").toLowerCase();
    const isJain = Boolean(item.jainFriendly ?? item.jain_friendly);

    if (userDiet === "jain" && !isJain) {
      dietViolations.push({ itemName: item.name, reason: "Not Jain-friendly" });
    } else if (userDiet === "veg" && vegType !== "veg") {
      dietViolations.push({ itemName: item.name, reason: vegType });
    } else if (userDiet === "eggetarian" && vegType === "nonveg") {
      dietViolations.push({ itemName: item.name, reason: "Non-Veg" });
    }
  }

  const budgetLimit = Number(profile.budget) || 500;
  const withinBudget = subtotal <= budgetLimit;

  return {
    subtotal,
    budgetLimit,
    withinBudget,
    overBy: Math.max(0, subtotal - budgetLimit),
    flaggedAllergens,
    allergenSafe: flaggedAllergens.length === 0,
    dietViolations,
    dietSafe: dietViolations.length === 0,
    allClear: withinBudget && flaggedAllergens.length === 0 && dietViolations.length === 0,
  };
}

const VALID_TABS = new Set(["dashboard", "menus", "chat", "cart", "group", "orders", "settings"]);

function getTabFromUrl() {
  try {
    const tab = new URLSearchParams(window.location.search).get("tab");
    return tab && VALID_TABS.has(tab) ? tab : "dashboard";
  } catch {
    return "dashboard";
  }
}

export function AppProvider({ children }) {
  const { user: authUser, handleLogout, refreshUser } = useAuth();

  const [profileOverrides, setProfileOverrides] = useState({});
  const [activeTab, setActiveTabState] = useState(() => getTabFromUrl());

  const setActiveTab = useCallback((nextTab) => {
    const target = VALID_TABS.has(nextTab) ? nextTab : "dashboard";
    setActiveTabState((prev) => {
      if (prev === target) return prev;
      try {
        const url = new URL(window.location.href);
        if (target === "dashboard") {
          url.searchParams.delete("tab");
        } else {
          url.searchParams.set("tab", target);
        }
        window.history.pushState({ tab: target }, "", url.toString());
      } catch {
        // ignore history API errors
      }
      return target;
    });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setActiveTabState(getTabFromUrl());
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);
  const [cartItems, setCartItems] = useState([]);
  const [recentOrdersRaw, setRecentOrders] = useState([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [dataLoading, setDataLoading] = useState(true);
  const [chatMessages, setChatMessages] = useState(initialChatMessages);
  const [preferences, setPreferences] = useState({
    totalOrders: 0,
    avgOrderTotal: 0,
    topRestaurants: [],
    topDishes: [],
    topCuisines: [],
    summaryText: "No past orders yet.",
  });
  const [pendingPrompt, setPendingPrompt] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [toast, setToast] = useState(null);

  const userProfile = useMemo(() => {
    const base = {
      name: authUser?.name || "User",
      email: authUser?.email || "",
      city: authUser?.city || "Bengaluru",
      address: authUser?.address || "",
      diet: authUser?.diet || "veg",
      allergens: Array.isArray(authUser?.allergens) ? authUser.allergens : [],
      budget: Number(authUser?.budget) > 0 ? Number(authUser.budget) : 500,
    };
    return { ...base, ...profileOverrides };
  }, [authUser, profileOverrides]);

  const showToast = useCallback((message, tone = "success") => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3000);
  }, []);

  // Load real cart, orders, persistent chat history & G2 preference memory from MongoDB
  const loadUserData = useCallback(async () => {
    if (!authUser) {
      setCartItems([]);
      setRecentOrders([]);
      setChatMessages(initialChatMessages);
      setPreferences({
        totalOrders: 0,
        avgOrderTotal: 0,
        topRestaurants: [],
        topDishes: [],
        topCuisines: [],
        summaryText: "No past orders yet.",
      });
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    try {
      const [cartData, orderData, chatData] = await Promise.all([
        fetchCart(),
        fetchOrders(),
        fetchChatHistoryApi(),
      ]);
      setCartItems(Array.isArray(cartData?.items) ? cartData.items : []);
      setRecentOrders(Array.isArray(orderData?.orders) ? orderData.orders : []);
      if (Array.isArray(chatData?.messages) && chatData.messages.length > 0) {
        setChatMessages(chatData.messages);
      } else {
        setChatMessages(initialChatMessages);
      }
      if (chatData?.preferences) {
        setPreferences(chatData.preferences);
      }
    } catch (err) {
      console.error("Failed to load user data:", err);
      setCartItems([]);
      setRecentOrders([]);
    } finally {
      setDataLoading(false);
    }
  }, [authUser]);

  useEffect(() => {
    loadUserData();
  }, [loadUserData]);

  // Tick every second while there is an order still in progress
  useEffect(() => {
    const hasActive = recentOrdersRaw.some((o) => {
      if (o.status === "DELIVERED" || o.status === "CANCELLED") return false;
      const totalMs = Math.max(60, (Number(o.etaMins) || 25) * 60) * 1000;
      const createdMs = new Date(o.createdAt ?? Date.now()).getTime();
      return Date.now() - createdMs < totalMs + 2000;
    });

    if (!hasActive) return undefined;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [recentOrdersRaw]);

  // Compute live status, countdown seconds, and progress % from createdAt & exact dataset ETA
  const recentOrders = useMemo(() => {
    return recentOrdersRaw.map((order) => {
      if (order.status === "CANCELLED") {
        return {
          ...order,
          statusMessage: order.statusMessage || "Order cancelled by user",
          remainingSeconds: 0,
          progressPct: 0,
          nextStageInSeconds: 0,
          nextStageLabel: null,
        };
      }
      if (order.status === "DELIVERED" && !order.createdAt) {
        return { ...order, remainingSeconds: 0, progressPct: 100, nextStageInSeconds: 0, nextStageLabel: null };
      }

      const totalSec = Math.max(60, (Number(order.etaMins) || 25) * 60);
      const createdMs = new Date(order.createdAt ?? nowMs).getTime();
      const elapsedSec = Math.max(0, (nowMs - createdMs) / 1000);
      const ratio = Math.min(1, elapsedSec / totalSec);
      const remainingSeconds = Math.max(0, Math.ceil(totalSec - elapsedSec));
      const progressPct = Math.round(ratio * 100);

      let status = "PLACED";
      let statusMessage = `Order sent to ${order.restaurantName}`;
      let nextStageLabel = "Accepted";
      let nextThresholdRatio = 0.1;

      if (ratio >= 1) {
        status = "DELIVERED";
        statusMessage = "Delivered! Enjoy your meal";
        nextStageLabel = null;
        nextThresholdRatio = 1;
      } else if (ratio >= 0.7) {
        status = "OUT_FOR_DELIVERY";
        statusMessage = "Delivery partner is on the way";
        nextStageLabel = "Delivered";
        nextThresholdRatio = 1;
      } else if (ratio >= 0.25) {
        status = "PREPARING";
        statusMessage = `Chef is preparing your ${order.itemSummary}`;
        nextStageLabel = "Out for delivery";
        nextThresholdRatio = 0.7;
      } else if (ratio >= 0.1) {
        status = "ACCEPTED";
        statusMessage = `${order.restaurantName} accepted your order`;
        nextStageLabel = "Preparing";
        nextThresholdRatio = 0.25;
      }

      const nextStageInSeconds = nextStageLabel
        ? Math.max(1, Math.ceil(totalSec * nextThresholdRatio - elapsedSec))
        : 0;

      return {
        ...order,
        status,
        statusMessage,
        remainingSeconds,
        progressPct,
        nextStageLabel,
        nextStageInSeconds,
      };
    });
  }, [recentOrdersRaw, nowMs]);

  const liveOrder = useMemo(() => {
    const active = recentOrders.find(
      (o) => o.status !== "DELIVERED" && o.status !== "CANCELLED"
    );
    if (active) return active;

    // Keep just-delivered order visible for 60s so user sees the 5/5 DELIVERED state
    const latest = recentOrders[0];
    if (latest?.status === "DELIVERED" && latest?.createdAt) {
      const totalMs = Math.max(60, (Number(latest.etaMins) || 25) * 60) * 1000;
      const doneMs = new Date(latest.createdAt).getTime() + totalMs;
      if (nowMs - doneMs < 60_000) return latest;
    }
    return null;
  }, [recentOrders, nowMs]);

  const updateProfile = useCallback(
    async (updates) => {
      setProfileOverrides((prev) => ({ ...prev, ...updates }));
      try {
        await updateUserProfileApi(updates);
        await refreshUser?.();
        setProfileOverrides({});
        showToast("Profile preferences saved");
      } catch (err) {
        setProfileOverrides({});
        showToast(err.message || "Could not save profile changes", "error");
      }
    },
    [refreshUser, showToast]
  );

  const setSelectedCity = useCallback(
    (city) => {
      updateProfile({ city });
    },
    [updateProfile]
  );

  const addToCart = useCallback(
    async (dish, quantity = 1) => {
      const dishId = dish.dishId ?? dish.id;
      try {
        const data = await addCartItemApi(dishId, quantity);
        setCartItems(data.items ?? []);
        showToast(`Added ${dish.name} to cart`);
        return true;
      } catch (err) {
        showToast(err.message || "Could not add item to cart", "error");
        return false;
      }
    },
    [showToast]
  );

  const updateCartQuantity = useCallback(
    async (dishId, delta) => {
      const existing = cartItems.find((i) => i.dishId === dishId);
      if (!existing) return;
      const nextQty = existing.quantity + delta;
      try {
        const data = await updateCartItemApi(dishId, nextQty);
        setCartItems(data.items ?? []);
      } catch (err) {
        showToast(err.message || "Could not update quantity", "error");
      }
    },
    [cartItems, showToast]
  );

  const removeFromCart = useCallback(
    async (dishId) => {
      try {
        const data = await removeCartItemApi(dishId);
        setCartItems(data.items ?? []);
        showToast("Item removed from cart", "info");
      } catch (err) {
        showToast(err.message || "Could not remove item", "error");
      }
    },
    [showToast]
  );

  const clearCart = useCallback(async () => {
    try {
      const data = await clearCartApi();
      setCartItems(data.items ?? []);
    } catch (err) {
      showToast(err.message || "Could not clear cart", "error");
    }
  }, [showToast]);

  const reorderRecent = useCallback(
    async (order) => {
      const firstItem = order.items?.[0];
      if (!firstItem?.dishId) return;
      let addedCount = 0;
      for (const item of order.items) {
        const ok = await addToCart(
          { dishId: item.dishId, name: item.name },
          item.quantity || 1
        );
        if (ok) addedCount += 1;
      }
      if (addedCount > 0) {
        setActiveTab("cart");
      }
    },
    [addToCart]
  );

  const previewOrder = useCallback(
    async ({ items } = {}) => {
      try {
        return await previewOrderApi({ items });
      } catch (err) {
        showToast(err.message || "Could not preview order", "error");
        throw err;
      }
    },
    [showToast]
  );

  const placeOrder = useCallback(
    async ({ confirmationId, confirmHighValue = false, clearCartLocal = true } = {}) => {
      try {
        const data = await placeOrderApi({ confirmationId, confirmHighValue });
        const createdOrder = data.order;
        setRecentOrders((prev) => [createdOrder, ...prev]);
        if (clearCartLocal) {
          setCartItems([]);
        }
        setNotifications((prev) => [
          {
            id: `notif-${Date.now()}`,
            title: `Order ${createdOrder.orderId} placed`,
            detail: `${createdOrder.restaurantName} · ₹${createdOrder.total} · ETA ${createdOrder.etaMins} mins`,
            time: "Just now",
            unread: true,
          },
          ...prev,
        ]);
        showToast(`Order ${createdOrder.orderId} placed safely!`);
        return createdOrder;
      } catch (err) {
        showToast(err.message || "Could not place order", "error");
        throw err;
      }
    },
    [showToast]
  );

  const cancelOrder = useCallback(
    async (orderId) => {
      try {
        const data = await cancelOrderApi(orderId);
        const updated = data.order;
        setRecentOrders((prev) =>
          prev.map((o) => (o.orderId === orderId ? { ...o, ...updated } : o))
        );
        setNotifications((prev) => [
          {
            id: `notif-cancel-${Date.now()}`,
            title: `Order ${orderId} cancelled`,
            detail: `${updated.restaurantName} · Cancelled by user`,
            time: "Just now",
            unread: true,
          },
          ...prev,
        ]);
        showToast(`Order ${orderId} cancelled`, "info");
        return updated;
      } catch (err) {
        showToast(err.message || "Could not cancel order", "error");
        throw err;
      }
    },
    [showToast]
  );

  const clearChatHistory = useCallback(async () => {
    try {
      await clearChatHistoryApi();
      setChatMessages(initialChatMessages);
      showToast("Chat history cleared", "info");
    } catch (err) {
      showToast(err.message || "Could not clear chat", "error");
    }
  }, [showToast]);

  const updateChatPreviewStatus = useCallback(async (confirmationId, status) => {
    if (!confirmationId) return;
    try {
      await updateChatPreviewStatusApi(confirmationId, status);
    } catch {
      // non-fatal background sync
    }
  }, []);

  const sendPromptToGenie = useCallback((prompt) => {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    setPendingPrompt(trimmed);
    setActiveTab("chat");
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  }, []);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const guardrails = useMemo(
    () => evaluateGuardrails(cartItems, userProfile),
    [cartItems, userProfile]
  );

  const value = {
    userProfile,
    updateProfile,
    selectedCity: userProfile.city,
    setSelectedCity,
    activeTab,
    setActiveTab,
    cartItems,
    setCartItems,
    cartCount,
    dataLoading,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    reorderRecent,
    guardrails,
    liveOrder,
    recentOrders,
    previewOrder,
    placeOrder,
    cancelOrder,
    chatMessages,
    setChatMessages,
    preferences,
    clearChatHistory,
    updateChatPreviewStatus,
    pendingPrompt,
    setPendingPrompt,
    sendPromptToGenie,
    notifications,
    markAllNotificationsRead,
    toast,
    showToast,
    handleLogout,
    reloadUserData: loadUserData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return ctx;
}
