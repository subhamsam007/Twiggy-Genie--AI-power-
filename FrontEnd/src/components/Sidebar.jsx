import {
  ClipboardList,
  Compass,
  Home,
  LogOut,
  MessageCircle,
  Settings,
  ShoppingCart,
  Users,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: Home },
  { id: "menus", label: "Explore Menus", icon: Compass },
  { id: "chat", label: "Genie Chat", icon: MessageCircle },
  { id: "cart", label: "My Cart", icon: ShoppingCart, badgeKey: "cartCount" },
  { id: "group", label: "Group Orders", icon: Users },
  { id: "orders", label: "Orders", icon: ClipboardList },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function Sidebar({ mobileOpen, onClose }) {
  const { activeTab, setActiveTab, cartCount, userProfile, handleLogout } = useApp();
  const navigate = useNavigate();

  const firstName = (userProfile?.name || "Subham").trim().split(/\s+/)[0];
  const initials = firstName.slice(0, 1).toUpperCase();

  const selectTab = (id) => {
    setActiveTab(id);
    onClose?.();
  };

  const onLogout = async () => {
    await handleLogout();
    navigate("/login", { replace: true });
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/35 backdrop-blur-[2px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Primary navigation"
        className={`twiggy-sidebar fixed inset-y-0 left-0 z-50 flex w-[262px] flex-col transition-transform duration-300 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        }`}
      >
        {/* Brand */}
        <div className="flex h-[94px] items-center justify-between px-4">
          <button
            type="button"
            onClick={() => selectTab("dashboard")}
            className="flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FC8019] rounded-2xl"
          >
            <img
              src="/favicon.svg"
              alt="Twiggy Genie AI"
              className="h-14 w-14 shrink-0 rounded-2xl object-contain shadow-[0_6px_16px_-4px_rgba(234,88,12,0.28)]"
            />
            <span className="text-[16px] font-extrabold leading-tight tracking-tight text-[#221912]">
              Twiggy
              <br />
              Genie <span className="text-[#D95D14]">AI</span>
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#746254] hover:bg-[#F0EBE3] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 px-3 py-2">
          {NAV_ITEMS.map(({ id, label, icon: Icon, badgeKey }) => {
            const isActive = activeTab === id;
            const badgeValue = badgeKey === "cartCount" ? cartCount : 0;

            return (
              <button
                key={id}
                type="button"
                onClick={() => selectTab(id)}
                aria-current={isActive ? "page" : undefined}
                className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-[14px] font-medium transition-all ${
                  isActive
                    ? "twiggy-nav-active font-semibold"
                    : "text-[#59483C] hover:translate-x-0.5 hover:bg-[#F0EBE3] hover:text-[#221912]"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-[18px] w-[18px] transition-colors ${
                      isActive ? "text-[#EA6E20]" : "text-[#746254] group-hover:text-[#221912]"
                    }`}
                    strokeWidth={isActive ? 2.2 : 1.85}
                  />
                  <span>{label}</span>
                </span>

                {badgeValue > 0 && (
                  <span
                    className={`inline-flex min-w-[22px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                      isActive
                        ? "bg-[#EA6E20] text-white"
                        : "bg-[#FAECE0] text-[#B84A0C]"
                    }`}
                  >
                    {badgeValue}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="border-t border-[#E8E1D7] p-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => selectTab("settings")}
              className="flex min-w-0 items-center gap-2.5 text-left"
            >
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1F2937] text-sm font-bold text-white">
                {initials}
                <span
                  className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#1E8248]"
                  aria-hidden="true"
                />
              </span>
              <span className="truncate text-[14px] font-semibold text-[#221912]">
                {firstName}
              </span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              title="Log out"
              aria-label="Log out"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#746254] transition-colors hover:bg-[#FBEAE8] hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
