import { useState } from "react";
import { Bell, CheckCheck, ChevronDown, MapPin, Menu } from "lucide-react";
import { CITIES } from "../data/mockData.js";
import { useApp } from "../context/AppContext.jsx";

export default function Topbar({ onOpenSidebar }) {
  const {
    userProfile,
    selectedCity,
    setSelectedCity,
    notifications,
    markAllNotificationsRead,
    setActiveTab,
  } = useApp();
  const [notifOpen, setNotifOpen] = useState(false);

  const firstName = (userProfile?.name || "Subham").trim().split(/\s+/)[0];
  const initials = firstName.slice(0, 1).toUpperCase();
  const unreadCount = notifications.filter((n) => n.unread).length;

  return (
    <header className="flex flex-wrap items-center justify-between gap-4 pb-6 pt-1">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open navigation menu"
          className="mt-1 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E8E1D7] bg-[#FDFBF8] text-[#221912] shadow-sm hover:bg-[#F5F1EB] lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div>
          <h1 className="flex items-center gap-2.5 text-[24px] font-extrabold leading-tight tracking-tight text-[#221912] sm:text-[28px]">
            <img
              src="/favicon.svg"
              alt=""
              aria-hidden="true"
              className="h-9 w-9 shrink-0 rounded-xl object-contain shadow-[0_4px_12px_-3px_rgba(234,110,32,0.28)] sm:h-10 sm:w-10"
            />
            <span>Welcome back, {firstName}</span>
          </h1>
          <p className="mt-1 max-w-[600px] text-[14px] leading-snug text-[#59483C]">
            Order delicious food from top restaurants with{" "}
            <strong className="font-semibold text-[#D95D14]">Twiggy Genie AI</strong> — diet-aware,
            allergen-safe &amp; budget-checked ordering powered by MCP.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        {/* City Selector Pill */}
        <label className="relative inline-flex cursor-pointer items-center rounded-xl border border-[#E8E1D7] bg-[#FDFBF8] px-3 py-2 text-[13.5px] font-medium text-[#221912] shadow-[0_1px_4px_rgba(17,24,39,0.03)] transition-colors hover:border-[#D5CBBF]">
          <MapPin className="mr-1.5 h-4 w-4 text-[#746254]" strokeWidth={2} />
          <span className="sr-only">Select delivery city</span>
          <select
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="cursor-pointer appearance-none bg-transparent pr-5 font-medium text-[#221912] focus:outline-none"
          >
            {CITIES.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-[#746254]"
            aria-hidden="true"
          />
        </label>

        {/* Notifications Bell */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label={`Notifications (${unreadCount} unread)`}
            aria-expanded={notifOpen}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E8E1D7] bg-[#FDFBF8] text-[#4D3E33] shadow-[0_1px_4px_rgba(17,24,39,0.03)] transition-colors hover:bg-[#F5F1EB]"
          >
            <Bell className="h-[18px] w-[18px]" strokeWidth={1.9} />
            {unreadCount > 0 && (
              <span
                className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#EA6E20] ring-2 ring-[#FDFBF8]"
                aria-hidden="true"
              />
            )}
          </button>

          {notifOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setNotifOpen(false)}
                aria-hidden="true"
              />
              <div
                role="dialog"
                aria-label="Notifications"
                className="absolute right-0 z-40 mt-2 w-[310px] rounded-2xl border border-[#E8E1D7] bg-[#FDFBF8] p-3 shadow-xl"
              >
                <div className="flex items-center justify-between px-1 pb-2">
                  <span className="text-[13.5px] font-bold text-[#221912]">Notifications</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#EA6E20] hover:underline"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>
                <ul className="space-y-1.5">
                  {notifications.length === 0 ? (
                    <li className="rounded-xl bg-[#F5F1EB] px-3 py-4 text-center text-[12.5px] text-[#746254]">
                      No notifications yet.
                    </li>
                  ) : (
                    notifications.map((item) => (
                      <li
                        key={item.id}
                        className={`rounded-xl px-3 py-2.5 text-[12.5px] ${item.unread ? "bg-[#FBF0E4]" : "bg-[#F5F1EB]"
                          }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#221912]">{item.title}</span>
                          <span className="shrink-0 text-[11px] text-[#746254]">{item.time}</span>
                        </div>
                        <p className="mt-0.5 text-[#746254]">{item.detail}</p>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </>
          )}
        </div>

        {/* Profile Avatar */}
        <button
          type="button"
          onClick={() => setActiveTab("settings")}
          aria-label="Open profile settings"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#1F2937] to-[#374151] text-[14px] font-bold text-white ring-2 ring-[#FDFBF8] shadow-sm transition-transform hover:scale-[1.03]"
        >
          {initials}
        </button>
      </div>
    </header>
  );
}
