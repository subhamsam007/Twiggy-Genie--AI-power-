/**
 * ============================================================================
 * FILE: FrontEnd/src/features/bonus/ContextSuggestionBanner.jsx
 * ============================================================================
 * WHAT THIS FILE CONTAINS:
 *   Compact banner displaying live weather (Open-Meteo) + IST time-of-day
 *   meal suggestions for the user's selected city.
 *
 * WHAT THIS FILE IS USED FOR:
 *   Shown on the Dashboard (and clickable to send the contextual craving prompt
 *   straight into Genie Chat).
 *
 * WHAT THIS FILE DOES:
 *   Fetches `GET /api/context?city=...` whenever the city changes, picks a
 *   matching weather/time icon, and wires a one-click "Ask Genie" button.
 * ============================================================================
 */

import { useEffect, useState } from "react";
import { CloudRain, Moon, Sparkles, Sun, Sunrise, Sunset, Thermometer } from "lucide-react";
import { useApp } from "../../context/AppContext.jsx";
import { fetchContextSuggestionApi } from "../../services/api.js";

function getIcon(context) {
  if (context?.weather?.isRainy) return CloudRain;
  const label = context?.timeLabel;
  if (label === "Morning") return Sunrise;
  if (label === "Afternoon") return Sun;
  if (label === "Evening") return Sunset;
  if (label === "Night" || label === "Late Night") return Moon;
  return Thermometer;
}

export default function ContextSuggestionBanner() {
  const { selectedCity, sendPromptToGenie } = useApp();
  const [context, setContext] = useState(null);

  useEffect(() => {
    let active = true;
    fetchContextSuggestionApi(selectedCity)
      .then((data) => {
        if (active) setContext(data);
      })
      .catch(() => {
        if (active) setContext(null);
      });
    return () => {
      active = false;
    };
  }, [selectedCity]);

  if (!context) return null;

  const Icon = getIcon(context);

  return (
    <section
      aria-label="Time and weather food suggestion"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F5DEC8] bg-gradient-to-r from-[#FFF8F1] via-[#FFFDF9] to-[#FFFFFF] px-4 py-3 shadow-[0_2px_8px_rgba(252,128,25,0.06)]"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F9E9D9] text-[#EA6E20]">
          <Icon className="h-[18px] w-[18px]" strokeWidth={2.1} />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold text-[#B84A0C]">
            <span>
              {context.timeLabel} · {context.mealSlot}
            </span>
            <span className="text-[#D1D5DB]">•</span>
            <span>
              {context.weather?.tempC}°C {context.weather?.condition} in {context.city}
            </span>
          </div>
          <p className="truncate text-[13.5px] font-medium text-[#221912]">{context.headline}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => sendPromptToGenie(context.suggestionPrompt)}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#EBBF9A] bg-[#FDFBF8] px-3.5 py-1.5 text-[12.5px] font-semibold text-[#B84A0C] transition-colors hover:bg-[#FAECE0]"
      >
        <Sparkles className="h-3.5 w-3.5 text-[#EA6E20]" />
        Suggest for now
      </button>
    </section>
  );
}
