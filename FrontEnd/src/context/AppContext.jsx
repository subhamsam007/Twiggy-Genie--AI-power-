import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { initialChatMessages, normalizeAllergen } from "../data/mockData.js";
import { useAuth } from "../features/auth/components/hooks/useauth.js";
import {
  addCartItemApi,
  clearCartApi,
  fetchCart,
  fetchOrders,
  placeOrderApi,
  removeCartItemApi,
  updateCartItemApi,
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

export function AppProvider({ children }) {
  const { user: authUser, handleLogout, refreshUser } = useAuth();

  const [profileOverrides, setProfileOverrides] = useState({});
  const [activeTab, setActiveTab] = useState("dashboard");
  const [cartItems, setCartItems] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [chatMessages, setChatMessages] = useState(initialChatMessages);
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

  // Load real cart & orders from MongoDB when logged in (starts empty if user added nothing)
  const loadUserData = useCallback(async () => {
    if (!authUser) {
      setCartItems([]);
      setRecentOrders([]);
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    try {
      const [cartData, orderData] = await Promise.all([fetchCart(), fetchOrders()]);
      setCartItems(Array.isArray(cartData?.items) ? cartData.items : []);
      setRecentOrders(Array.isArray(orderData?.orders) ? orderData.orders : []);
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

  const liveOrder = useMemo(() => {
    return recentOrders.find((o) => o.status !== "DELIVERED") ?? null;
  }, [recentOrders]);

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

  const placeOrder = useCallback(
    async ({ items, confirmationId } = {}) => {
      try {
        const data = await placeOrderApi({ items, confirmationId });
        const createdOrder = data.order;
        setRecentOrders((prev) => [createdOrder, ...prev]);
        if (!items || items.length === 0) {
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
    placeOrder,
    chatMessages,
    setChatMessages,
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
