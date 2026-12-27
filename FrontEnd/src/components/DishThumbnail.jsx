/**
 * ============================================================================
 * FILE: FrontEnd/src/components/DishThumbnail.jsx
 * ============================================================================
 * WHAT THIS FILE CONTAINS:
 *   Real food photography thumbnail component with material depth & hover zoom.
 *
 * HOW TO USE YOUR OWN REAL PHOTOS:
 *   Drop local JPG files inside `FrontEnd/public/images/dishes/`:
 *     biryani.jpg, dosa.jpg, idli.jpg, coffee.jpg, bowl.jpg, salad.jpg, curry.jpg
 *   This component tries your local file first and automatically falls back
 *   to verified real Unsplash food photography (or a sleek minimal tile if
 *   offline — zero cartoon SVGs).
 * ============================================================================
 */

import { useState } from "react";
import { Utensils } from "lucide-react";

const REAL_PHOTOS = {
  biryani: {
    local: "/images/dishes/biryani.jpg",
    remote:
      "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=240&q=80",
    label: "Biryani dish",
    bg: "from-amber-900/80 to-orange-800/80",
  },
  dosa: {
    local: "/images/dishes/dosa.jpg",
    remote:
      "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=240&q=80",
    label: "Dosa dish",
    bg: "from-amber-800/80 to-yellow-700/80",
  },
  idli: {
    local: "/images/dishes/idli.jpg",
    remote:
      "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=240&q=80",
    label: "South Indian breakfast",
    bg: "from-emerald-900/75 to-amber-800/75",
  },
  coffee: {
    local: "/images/dishes/coffee.jpg",
    remote:
      "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=240&q=80",
    label: "Filter coffee & desserts",
    bg: "from-stone-900/85 to-amber-900/80",
  },
  bowl: {
    local: "/images/dishes/bowl.jpg",
    remote:
      "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=240&q=80",
    label: "Meal bowl",
    bg: "from-slate-800/80 to-orange-900/75",
  },
  salad: {
    local: "/images/dishes/salad.jpg",
    remote:
      "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=240&q=80",
    label: "Fresh healthy bowl",
    bg: "from-emerald-900/80 to-teal-800/80",
  },
  curry: {
    local: "/images/dishes/curry.jpg",
    remote:
      "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=240&q=80",
    label: "Indian curry dish",
    bg: "from-red-900/80 to-orange-800/80",
  },
};

export default function DishThumbnail({ type = "biryani", size = "md", className = "" }) {
  const config = REAL_PHOTOS[type] ?? REAL_PHOTOS.biryani;
  const [stage, setStage] = useState("local"); // "local" -> "remote" -> "fallback"

  const sizeClass =
    size === "sm"
      ? "h-11 w-11 rounded-xl"
      : size === "lg"
        ? "h-20 w-20 rounded-2xl"
        : "h-12 w-12 rounded-xl";

  const src = stage === "local" ? config.local : config.remote;

  return (
    <div
      className={`twiggy-thumb shrink-0 bg-gradient-to-br ${config.bg} ${sizeClass} ${className}`}
    >
      {stage === "fallback" ? (
        <div className="flex h-full w-full items-center justify-center text-white/85">
          <Utensils className="h-5 w-5" strokeWidth={1.8} />
        </div>
      ) : (
        <img
          src={src}
          alt={config.label}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          onError={() => {
            if (stage === "local") setStage("remote");
            else setStage("fallback");
          }}
        />
      )}
    </div>
  );
}
