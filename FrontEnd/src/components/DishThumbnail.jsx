const THUMB_CONFIG = {
  biryani: {
    bg: "from-amber-100 via-orange-100 to-amber-200",
    svg: (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <circle cx="32" cy="34" r="21" fill="#78350F" opacity="0.22" />
        <ellipse cx="32" cy="33" rx="20" ry="18" fill="#FEF3C7" stroke="#D97706" strokeWidth="2.5" />
        <ellipse cx="32" cy="32" rx="15" ry="13" fill="#F59E0B" />
        <circle cx="26" cy="28" r="2.2" fill="#FEF9C3" />
        <circle cx="36" cy="27" r="2.4" fill="#DC2626" opacity="0.85" />
        <circle cx="31" cy="34" r="2.8" fill="#FFFBEB" />
        <circle cx="39" cy="35" r="2" fill="#16A34A" />
        <circle cx="25" cy="36" r="2.1" fill="#16A34A" />
        <path d="M23 24c4-2 12-2 18 0" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  dosa: {
    bg: "from-yellow-50 via-amber-100 to-orange-100",
    svg: (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <ellipse cx="32" cy="40" rx="23" ry="10" fill="#F3F4F6" stroke="#D1D5DB" strokeWidth="2" />
        <path d="M12 38L44 21c5-2.5 11 4 8 10L20 44c-5 2-11-3-8-6Z" fill="#D97706" />
        <path d="M16 37L43 24" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
        <circle cx="45" cy="42" r="5" fill="#FEF3C7" stroke="#E5E7EB" strokeWidth="1.5" />
        <circle cx="45" cy="42" r="3" fill="#16A34A" opacity="0.75" />
        <circle cx="24" cy="45" r="4.5" fill="#EA580C" opacity="0.85" />
      </svg>
    ),
  },
  idli: {
    bg: "from-emerald-50 via-amber-50 to-orange-50",
    svg: (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <ellipse cx="32" cy="41" rx="23" ry="10" fill="#ECFDF5" stroke="#86EFAC" strokeWidth="1.5" />
        <ellipse cx="25" cy="34" rx="11" ry="8" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="2" />
        <ellipse cx="39" cy="31" rx="11" ry="8" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="2" />
        <circle cx="24" cy="32" r="1.3" fill="#F59E0B" />
        <circle cx="28" cy="35" r="1.2" fill="#16A34A" />
        <circle cx="38" cy="29" r="1.3" fill="#F59E0B" />
        <circle cx="42" cy="33" r="1.2" fill="#16A34A" />
      </svg>
    ),
  },
  coffee: {
    bg: "from-amber-100 via-stone-100 to-orange-100",
    svg: (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <ellipse cx="32" cy="47" rx="14" ry="4" fill="#B45309" opacity="0.3" />
        <rect x="20" y="25" width="24" height="20" rx="5" fill="#92400E" />
        <ellipse cx="32" cy="25" rx="12" ry="4.5" fill="#FDE68A" />
        <ellipse cx="32" cy="25" rx="9" ry="3" fill="#78350F" />
        <path d="M26 17c0-3 2-3 2-6M32 16c0-3 2-3 2-6M38 17c0-3 2-3 2-6" stroke="#92400E" strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />
      </svg>
    ),
  },
  bowl: {
    bg: "from-orange-50 via-amber-100 to-yellow-100",
    svg: (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <path d="M12 31h40c-1 14-9 21-20 21S13 45 12 31Z" fill="#1F2937" />
        <ellipse cx="32" cy="31" rx="20" ry="7" fill="#FBBF24" />
        <circle cx="25" cy="30" r="3" fill="#16A34A" />
        <circle cx="34" cy="29" r="3.5" fill="#F97316" />
        <circle cx="40" cy="32" r="2.5" fill="#FEF9C3" />
      </svg>
    ),
  },
  salad: {
    bg: "from-emerald-50 via-green-100 to-lime-100",
    svg: (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <path d="M11 33h42c-1 13-10 20-21 20S12 46 11 33Z" fill="#FFFFFF" stroke="#D1D5DB" strokeWidth="2" />
        <circle cx="24" cy="30" r="7" fill="#22C55E" />
        <circle cx="34" cy="27" r="7.5" fill="#16A34A" />
        <circle cx="41" cy="31" r="6" fill="#4ADE80" />
        <circle cx="29" cy="32" r="3.2" fill="#EF4444" />
        <circle cx="37" cy="32" r="2.8" fill="#F59E0B" />
      </svg>
    ),
  },
  curry: {
    bg: "from-red-50 via-orange-100 to-amber-100",
    svg: (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <circle cx="32" cy="34" r="19" fill="#9A3412" opacity="0.2" />
        <ellipse cx="32" cy="33" rx="19" ry="17" fill="#E5E7EB" />
        <ellipse cx="32" cy="32" rx="15.5" ry="13.5" fill="#EA580C" />
        <rect x="24" y="27" width="6" height="6" rx="1.5" fill="#FEF3C7" />
        <rect x="33" y="31" width="6" height="6" rx="1.5" fill="#FEF3C7" />
        <circle cx="35" cy="25" r="2.5" fill="#16A34A" />
      </svg>
    ),
  },
};

export default function DishThumbnail({ type = "biryani", size = "md", className = "" }) {
  const config = THUMB_CONFIG[type] ?? THUMB_CONFIG.biryani;
  const sizeClass =
    size === "sm"
      ? "h-11 w-11 rounded-xl"
      : size === "lg"
        ? "h-20 w-20 rounded-2xl"
        : "h-12 w-12 rounded-xl";

  return (
    <div
      className={`shrink-0 overflow-hidden bg-gradient-to-br p-1 ${config.bg} ${sizeClass} ${className}`}
    >
      {config.svg}
    </div>
  );
}
