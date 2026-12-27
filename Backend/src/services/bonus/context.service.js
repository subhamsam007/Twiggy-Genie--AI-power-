/**
 * ============================================================================
 * FILE: Backend/src/services/bonus/context.service.js
 * ============================================================================
 * WHAT THIS FILE CONTAINS:
 *   Time-of-day (IST / Asia/Kolkata) and live weather context provider using
 *   the free, zero-API-key Open-Meteo API with 10-minute caching and fallback.
 *
 * WHAT THIS FILE IS USED FOR:
 *   Powers contextual food suggestions in both the Dashboard banner and Genie
 *   Chat (e.g. hot biryani/pakoras on a rainy evening, light idli in the
 *   morning, refreshing salads/lassi on a hot afternoon).
 *
 * WHAT THIS FILE DOES:
 *   1. Reads current IST hour and classifies Breakfast / Lunch / Evening Snack
 *      / Dinner / Late Night.
 *   2. Fetches live temperature & weather code for the user's city coordinates.
 *   3. Returns a crisp recommendation label, vibe, and one-click prompt for Genie.
 * ============================================================================
 */

const CITY_COORDS = {
  bengaluru: { lat: 12.9716, lng: 77.5946, label: "Bengaluru" },
  mumbai: { lat: 19.076, lng: 72.8777, label: "Mumbai" },
  delhi: { lat: 28.6139, lng: 77.209, label: "Delhi" },
  hyderabad: { lat: 17.385, lng: 78.4867, label: "Hyderabad" },
  chennai: { lat: 13.0827, lng: 80.2707, label: "Chennai" },
  pune: { lat: 18.5204, lng: 73.8567, label: "Pune" },
};

const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const weatherCache = new Map();

function mapWmoCode(code) {
  if (code === 0) return { condition: "Clear", isRainy: false };
  if ([1, 2, 3].includes(code)) return { condition: "Partly Cloudy", isRainy: false };
  if ([45, 48].includes(code)) return { condition: "Misty", isRainy: false };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) {
    return { condition: "Rainy", isRainy: true };
  }
  return { condition: "Pleasant", isRainy: false };
}

function getIstTimeContext(date = new Date()) {
  const istString = date.toLocaleString("en-US", {
    timeZone: "Asia/Kolkata",
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
  });
  const hour = Number(istString.split(":")[0]) || 12;

  if (hour >= 5 && hour < 11) {
    return {
      hour,
      timeLabel: "Morning",
      mealSlot: "Breakfast",
      vibe: "light idli, dosa, upma, or fresh coffee",
      defaultPrompt: "Suggest a quick, light breakfast under ₹250",
    };
  }
  if (hour >= 11 && hour < 16) {
    return {
      hour,
      timeLabel: "Afternoon",
      mealSlot: "Lunch",
      vibe: "filling biryani, rice bowls, or South Indian meals",
      defaultPrompt: "Suggest the best lunch nearby under ₹350",
    };
  }
  if (hour >= 16 && hour < 19) {
    return {
      hour,
      timeLabel: "Evening",
      mealSlot: "Evening Snack",
      vibe: "crispy street food, chaat, dosa, or sweet treats",
      defaultPrompt: "Suggest a tasty evening snack under ₹250",
    };
  }
  if (hour >= 19 && hour < 23) {
    return {
      hour,
      timeLabel: "Night",
      mealSlot: "Dinner",
      vibe: "comforting curries, biryani, or Chinese noodles",
      defaultPrompt: "Suggest a delicious dinner under ₹400",
    };
  }
  return {
    hour,
    timeLabel: "Late Night",
    mealSlot: "Late-Night Cravings",
    vibe: "quick comfort bites with fast delivery",
    defaultPrompt: "Suggest a quick late-night bite under ₹300",
  };
}

async function fetchCityWeather(city) {
  const key = (city || "bengaluru").trim().toLowerCase();
  const coords = CITY_COORDS[key] ?? CITY_COORDS.bengaluru;
  const cached = weatherCache.get(key);

  if (cached && Date.now() - cached.fetchedAt < WEATHER_CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lng}&current=temperature_2m,weather_code&timezone=Asia/Kolkata`;

    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const tempC = Math.round(Number(json?.current?.temperature_2m ?? 26));
    const code = Number(json?.current?.weather_code ?? 0);
    const mapped = mapWmoCode(code);

    const data = {
      city: coords.label,
      tempC,
      condition: mapped.condition,
      isRainy: mapped.isRainy,
      isHot: tempC >= 32,
      isCool: tempC <= 20,
      live: true,
    };

    weatherCache.set(key, { fetchedAt: Date.now(), data });
    return data;
  } catch {
    return {
      city: coords.label,
      tempC: 26,
      condition: "Pleasant",
      isRainy: false,
      isHot: false,
      isCool: false,
      live: false,
    };
  }
}

/**
 * Build complete time-of-day + weather suggestion context for a city.
 */
export async function getContextualSuggestions(city = "Bengaluru") {
  const time = getIstTimeContext();
  const weather = await fetchCityWeather(city);

  let headline = `${time.mealSlot} time — perfect for ${time.vibe}`;
  let suggestionPrompt = time.defaultPrompt;

  if (weather.isRainy) {
    headline = `Rainy ${time.timeLabel.toLowerCase()} (${weather.tempC}°C) — great for hot, spicy comfort food!`;
    suggestionPrompt = `It's rainy in ${weather.city}, suggest something hot and spicy under ₹350`;
  } else if (weather.isHot) {
    headline = `Warm ${weather.timeLabel.toLowerCase()} (${weather.tempC}°C) — go light, fresh, and cooling!`;
    suggestionPrompt = `It's hot in ${weather.city}, suggest a light healthy meal or dessert under ₹300`;
  } else if (weather.isCool) {
    headline = `Cool ${time.timeLabel.toLowerCase()} (${weather.tempC}°C) — warm biryani or spicy curry hits best!`;
    suggestionPrompt = `It's cool in ${weather.city}, suggest a warm comforting ${time.mealSlot.toLowerCase()} under ₹350`;
  }

  return {
    city: weather.city,
    timeLabel: time.timeLabel,
    mealSlot: time.mealSlot,
    vibe: time.vibe,
    weather,
    headline,
    suggestionPrompt,
    promptSummary: `Current context: ${time.timeLabel} (${time.mealSlot}, IST) in ${weather.city}. Weather: ${weather.tempC}°C, ${weather.condition}. Recommended vibe: ${time.vibe}.`,
  };
}
