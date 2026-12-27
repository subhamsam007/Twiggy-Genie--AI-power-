import { useState } from "react";
import { Ban, Check, IndianRupee, Leaf, MapPin, Pencil, Shield, X } from "lucide-react";
import { DIET_META } from "../../data/mockData.js";
import { useApp } from "../../context/AppContext.jsx";

function formatLabel(value) {
  return value
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function BudgetGauge({ budget }) {
  // Visual arc fill scaled smoothly against a ₹1000 reference cap
  const pct = Math.min(1, Math.max(0.18, Number(budget) / 1000));
  const arcLength = 56.5; // half circle radius 18 => pi * 18
  const dashOffset = arcLength * (1 - pct);

  return (
    <svg width="46" height="30" viewBox="0 0 46 30" fill="none" aria-hidden="true">
      <path
        d="M5 24 A18 18 0 0 1 41 24"
        stroke="#E5E7EB"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M5 24 A18 18 0 0 1 41 24"
        stroke="#FC8019"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray={arcLength}
        strokeDashoffset={dashOffset}
      />
      <line x1="23" y1="24" x2="29" y2="14" stroke="#6B7280" strokeWidth="2" strokeLinecap="round" />
      <circle cx="23" cy="24" r="2.6" fill="#374151" />
    </svg>
  );
}

export default function DietProfileCard() {
  const { userProfile, updateProfile } = useApp();
  const [editingAddress, setEditingAddress] = useState(false);
  const [addressDraft, setAddressDraft] = useState(userProfile.address);

  const dietInfo = DIET_META[userProfile.diet] ?? DIET_META.veg;
  const allergens = userProfile.allergens ?? [];

  const startEdit = () => {
    setAddressDraft(userProfile.address);
    setEditingAddress(true);
  };

  const saveAddress = () => {
    const trimmed = addressDraft.trim();
    if (!trimmed) return;
    updateProfile({ address: trimmed });
    setEditingAddress(false);
  };

  return (
    <section className="twiggy-card twiggy-card-lift flex h-full flex-col p-5" aria-labelledby="diet-profile-heading">
      <div className="flex items-center gap-2">
        <Shield className="h-[18px] w-[18px] text-[#EA6E20]" strokeWidth={2.2} />
        <h2 id="diet-profile-heading" className="text-[16px] font-bold text-[#221912]">
          Diet &amp; Safety Profile
        </h2>
      </div>

      {/* Diet Badge */}
      <div className="mt-4">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold shadow-sm ${dietInfo.badgeClass}`}
        >
          <Leaf className="h-3.5 w-3.5" strokeWidth={2.3} />
          {dietInfo.label}
        </span>
      </div>

      {/* Allergen Chips */}
      <div className="mt-3.5 flex flex-wrap gap-2">
        {allergens.length > 0 ? (
          allergens.map((allergen) => (
            <span
              key={allergen}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E8CFAF] bg-[#FCF3EA] px-3 py-1 text-[12.5px] font-medium text-[#7C4A15]"
            >
              <Ban className="h-3.5 w-3.5 text-[#A85610]" strokeWidth={2} />
              No {formatLabel(allergen)}
            </span>
          ))
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C5E0CC] bg-[#EAF5ED] px-3 py-1 text-[12.5px] font-medium text-[#1E8248]">
            No Allergens Blocked
          </span>
        )}
      </div>

      {/* Default Budget Box */}
      <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-[#E8E1D7] bg-[#FAF7F2] p-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#DDD5C9] bg-[#FDFBF8] text-[#4D3E33]">
            <IndianRupee className="h-4 w-4" strokeWidth={2.2} />
          </span>
          <div className="min-w-0">
            <p className="text-[12px] text-[#746254]">Default Budget:</p>
            <p className="text-[15.5px] font-bold text-[#221912] leading-snug">
              ₹{userProfile.budget}{" "}
              <span className="text-[13.5px] font-normal text-[#59483C]">/ order</span>
            </p>
          </div>
        </div>
        <BudgetGauge budget={userProfile.budget} />
      </div>

      {/* Delivery Address Box */}
      <div className="mt-3.5 flex flex-1 flex-col justify-center rounded-xl border border-[#E8E1D7] bg-[#FAF7F2] p-3.5">
        {editingAddress ? (
          <div className="space-y-2.5">
            <label htmlFor="dashboard-address-input" className="text-[12px] font-semibold text-[#4D3E33]">
              Update Delivery Address
            </label>
            <input
              id="dashboard-address-input"
              type="text"
              value={addressDraft}
              onChange={(e) => setAddressDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") saveAddress();
                if (e.key === "Escape") setEditingAddress(false);
              }}
              className="w-full rounded-lg border border-[#D5CBBF] bg-[#FDFBF8] px-3 py-2 text-[13px] text-[#221912] focus:border-[#EA6E20] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/20"
              autoFocus
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingAddress(false)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#DDD5C9] bg-[#FDFBF8] px-2.5 py-1 text-[12px] font-medium text-[#59483C] hover:bg-[#F0EBE3]"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
              <button
                type="button"
                onClick={saveAddress}
                className="inline-flex items-center gap-1 rounded-lg bg-[#EA6E20] px-2.5 py-1 text-[12px] font-semibold text-white hover:bg-[#D85E16]"
              >
                <Check className="h-3.5 w-3.5" />
                Save
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <MapPin className="mt-1 h-[18px] w-[18px] shrink-0 text-[#59483C]" strokeWidth={1.9} />
              <div className="min-w-0">
                <p className="text-[12px] text-[#746254]">Delivery Address:</p>
                <p className="mt-0.5 text-[13.5px] font-medium leading-snug text-[#221912]">
                  {userProfile.address}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={startEdit}
              aria-label="Edit delivery address"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E8E1D7] bg-[#FDFBF8] text-[#746254] transition-colors hover:border-[#EA6E20] hover:text-[#EA6E20]"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
