import { useState } from "react";
import { AlertCircle, CheckCircle2, ClipboardList, Info, LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import DishThumbnail from "../../../components/DishThumbnail.jsx";
import Sidebar from "../../../components/Sidebar.jsx";
import Topbar from "../../../components/Topbar.jsx";
import { AppProvider, useApp } from "../../../context/AppContext.jsx";
import {
  ALLERGEN_CHOICES,
  cuisineToThumb,
  DIET_META,
  normalizeAllergen,
} from "../../../data/mockData.js";
import MyCartPage from "../../cart/MyCartPage.jsx";
import GenieChatPage from "../../chat/GenieChatPage.jsx";
import GroupOrderPage from "../../bonus/GroupOrderPage.jsx";
import DashboardPage from "../../dashboard/DashboardPage.jsx";
import ExploreMenusPage from "../../menus/ExploreMenusPage.jsx";

function OrdersView() {
  const { recentOrders, liveOrder, reorderRecent, cancelOrder, setActiveTab } = useApp();
  const [cancellingId, setCancellingId] = useState(null);

  const canCancelLive = liveOrder && ["PLACED", "ACCEPTED", "PREPARING"].includes(liveOrder.status);

  const handleCancel = async (orderId) => {
    setCancellingId(orderId);
    try {
      await cancelOrder(orderId);
    } finally {
      setCancellingId(null);
    }
  };

  if (!liveOrder && recentOrders.length === 0) {
    return (
      <section className="twiggy-card mx-auto max-w-[540px] p-10 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F5E2CE] text-[#DE6218]">
          <ClipboardList className="h-7 w-7" />
        </span>
        <h2 className="mt-4 text-[20px] font-bold text-[#221912]">No orders yet</h2>
        <p className="mt-1.5 text-[14px] text-[#746254]">
          Orders you place from My Cart or Genie Chat will appear here.
        </p>
        <button
          type="button"
          onClick={() => setActiveTab("menus")}
          className="mt-6 rounded-xl bg-[#DE6218] px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-[#C95212]"
        >
          Explore Menus
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      {liveOrder && (
        <section className="twiggy-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[11.5px] font-bold uppercase tracking-wide text-[#DE6218]">
                Active Order
              </span>
              <h2 className="text-[17px] font-bold text-[#221912]">
                {liveOrder.orderId} · {liveOrder.restaurantName}
              </h2>
              <p className="text-[13px] text-[#746254]">{liveOrder.statusMessage}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-[#F5E2CE] px-3 py-1 text-[13px] font-bold text-[#A8400B]">
                {liveOrder.status.replaceAll("_", " ")}
              </span>
              {canCancelLive && (
                <button
                  type="button"
                  disabled={cancellingId === liveOrder.orderId}
                  onClick={() => handleCancel(liveOrder.orderId)}
                  className="rounded-lg border border-[#E2B8B4] bg-[#F5DFDD] px-3 py-1 text-[12.5px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                >
                  {cancellingId === liveOrder.orderId ? "Cancelling..." : "Cancel Order"}
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      <section className="twiggy-card p-5">
        <h2 className="text-[17px] font-bold text-[#221912]">Order History</h2>
        <ul className="mt-3 divide-y divide-[#F1F1F1]">
          {recentOrders.map((order) => (
            <li key={order.orderId} className="flex flex-wrap items-center justify-between gap-4 py-3.5">
              <div className="flex items-center gap-3.5">
                <DishThumbnail type={cuisineToThumb(order.cuisine)} />
                <div>
                  <p className="text-[14.5px] font-bold text-[#221912]">{order.restaurantName}</p>
                  <p className="text-[13px] text-[#746254]">
                    {order.orderId} · {order.itemSummary}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    order.status === "CANCELLED"
                      ? "bg-[#F5DFDD] text-rose-700"
                      : order.status === "DELIVERED"
                        ? "bg-[#E1EFE4] text-[#1F7A44]"
                        : "bg-[#F5E2CE] text-[#A8400B]"
                  }`}
                >
                  {order.status.replaceAll("_", " ")}
                </span>
                <span className="text-[14px] font-bold text-[#221912]">₹{order.total}</span>
                <button
                  type="button"
                  onClick={() => reorderRecent(order)}
                  className="rounded-lg border border-[#E2AE82] px-3.5 py-1.5 text-[13px] font-semibold text-[#A8400B] hover:bg-[#F5E2CE]"
                >
                  Reorder
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function SettingsView() {
  const { userProfile, updateProfile, handleLogout } = useApp();
  const navigate = useNavigate();

  const normalizedUserAllergens = (userProfile.allergens ?? []).map(normalizeAllergen);

  const toggleAllergen = (value) => {
    const exists = normalizedUserAllergens.includes(value);
    const next = exists
      ? normalizedUserAllergens.filter((a) => a !== value)
      : [...normalizedUserAllergens, value];
    updateProfile({ allergens: next });
  };

  const onLogout = async () => {
    await handleLogout();
    navigate("/login", { replace: true });
  };

  return (
    <section className="twiggy-card max-w-[680px] space-y-6 p-6">
      <div>
        <h2 className="text-[18px] font-bold text-[#221912]">Profile &amp; Safety Settings</h2>
        <p className="mt-0.5 text-[13.5px] text-[#746254]">
          Changes save directly to your MongoDB account and update guardrails immediately.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="text-[12.5px] font-semibold text-[#4D3E33]">Name</label>
          <p className="mt-1 rounded-xl border border-[#DDD2C2] bg-[#EFE7DA] px-3.5 py-2.5 text-[14px] font-medium text-[#221912]">
            {userProfile.name}
          </p>
        </div>
        <div>
          <label className="text-[12.5px] font-semibold text-[#4D3E33]">Email</label>
          <p className="mt-1 rounded-xl border border-[#DDD2C2] bg-[#EFE7DA] px-3.5 py-2.5 text-[14px] font-medium text-[#221912]">
            {userProfile.email}
          </p>
        </div>
      </div>

      <div>
        <span className="text-[12.5px] font-semibold text-[#4D3E33]">Diet Enforcement</span>
        <div className="mt-2 flex flex-wrap gap-2">
          {["veg", "jain", "eggetarian", "nonveg"].map((key) => {
            const meta = DIET_META[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => updateProfile({ diet: key })}
                className={`rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
                  userProfile.diet === key
                    ? "border-[#2D8650] bg-[#1F7A44] text-white"
                    : "border-[#CFC2AF] bg-[#F8F3EB] text-[#59483C] hover:bg-[#EFE7DA]"
                }`}
              >
                {meta.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <span className="text-[12.5px] font-semibold text-[#4D3E33]">Blocked Allergens</span>
        <div className="mt-2 flex flex-wrap gap-2">
          {ALLERGEN_CHOICES.map((a) => {
            const active = normalizedUserAllergens.includes(a.value);
            return (
              <button
                key={a.value}
                type="button"
                onClick={() => toggleAllergen(a.value)}
                className={`rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                  active
                    ? "border-[#DE6218] bg-[#F5E2CE] font-semibold text-[#A8400B]"
                    : "border-[#CFC2AF] bg-[#F8F3EB] text-[#59483C] hover:bg-[#EFE7DA]"
                }`}
              >
                {active ? `No ${a.label}` : a.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label htmlFor="settings-budget" className="text-[12.5px] font-semibold text-[#4D3E33]">
          Default Budget Per Order (₹)
        </label>
        <input
          id="settings-budget"
          type="number"
          min="1"
          defaultValue={userProfile.budget}
          onBlur={(e) => {
            const val = Number(e.target.value);
            if (Number.isFinite(val) && val > 0 && val !== userProfile.budget) {
              updateProfile({ budget: val });
            }
          }}
          className="mt-1.5 h-11 w-48 rounded-xl border border-[#DDD2C2] bg-[#F8F3EB] px-3.5 text-[14px] font-semibold text-[#221912] focus:border-[#DE6218] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/15"
        />
      </div>

      <div className="border-t border-[#DDD2C2] pt-4">
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 rounded-xl border border-[#E2B8B4] bg-[#F5DFDD] px-4 py-2 text-[13.5px] font-semibold text-rose-700 hover:bg-rose-100"
        >
          <LogOut className="h-4 w-4" />
          Log out of Twiggy
        </button>
      </div>
    </section>
  );
}

function DashboardShell() {
  const { activeTab, toast } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen text-[#221912]">
      <Sidebar mobileOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="mx-auto w-full max-w-[1340px] flex-1 px-4 py-6 sm:px-7 lg:px-9">
          <Topbar onOpenSidebar={() => setSidebarOpen(true)} />

          <main key={activeTab} className="twiggy-tab-stage">
            {activeTab === "dashboard" && <DashboardPage />}
            {activeTab === "menus" && <ExploreMenusPage />}
            {activeTab === "chat" && <GenieChatPage />}
            {activeTab === "cart" && <MyCartPage />}
            {activeTab === "group" && <GroupOrderPage />}
            {activeTab === "orders" && <OrdersView />}
            {activeTab === "settings" && <SettingsView />}
          </main>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="twiggy-toast fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-2xl border border-white/10 bg-[#0F172A] px-4 py-3 text-[13px] font-medium text-white"
        >
          {toast.tone === "error" ? (
            <AlertCircle className="h-4 w-4 text-rose-400" />
          ) : toast.tone === "info" ? (
            <Info className="h-4 w-4 text-[#DE6218]" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default function Home() {
  return (
    <AppProvider>
      <DashboardShell />
    </AppProvider>
  );
}
