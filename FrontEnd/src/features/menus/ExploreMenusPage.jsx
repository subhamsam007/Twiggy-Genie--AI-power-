import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Loader2,
  Minus,
  Plus,
  Search,
  Star,
} from "lucide-react";
import DishThumbnail from "../../components/DishThumbnail.jsx";
import {
  cuisineToThumb,
  DIET_META,
  formatAllergenLabel,
  normalizeAllergen,
} from "../../data/mockData.js";
import { useApp } from "../../context/AppContext.jsx";
import {
  fetchDishes,
  fetchRestaurantMenu,
  fetchRestaurants,
} from "../../services/api.js";

const FILTER_PILLS = [
  { id: "all", label: "All" },
  { id: "veg", label: "Veg" },
  { id: "jain", label: "Jain" },
  { id: "egg", label: "Eggetarian" },
  { id: "nonveg", label: "Non-Veg" },
  { id: "under300", label: "Under ₹300" },
  { id: "spicy", label: "Spicy" },
];

export default function ExploreMenusPage() {
  const { userProfile, selectedCity, cartItems, addToCart, updateCartQuantity } = useApp();

  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [cuisineFilter, setCuisineFilter] = useState("all");
  const [maxEta, setMaxEta] = useState("");
  const [cuisines, setCuisines] = useState([]);

  const [restaurants, setRestaurants] = useState([]);
  const [totalRestaurants, setTotalRestaurants] = useState(0);
  const [expandedMenus, setExpandedMenus] = useState({});
  const [loadingMenuId, setLoadingMenuId] = useState(null);

  const [dishResults, setDishResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const blockedAllergens = useMemo(
    () => (userProfile.allergens ?? []).map(normalizeAllergen).filter(Boolean),
    [userProfile.allergens]
  );

  const isDishSearchMode =
    activeFilter !== "all" || Boolean(maxEta) || searchQuery.trim().length > 0;

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (isDishSearchMode) {
        const dietParam = ["veg", "jain", "egg", "nonveg"].includes(activeFilter)
          ? activeFilter
          : "";
        const data = await fetchDishes({
          city: selectedCity,
          cuisine: cuisineFilter !== "all" ? cuisineFilter : "",
          diet: dietParam,
          spice: activeFilter === "spicy" ? "spicy" : "",
          max_price: activeFilter === "under300" ? 300 : "",
          max_eta: maxEta,
          q: searchQuery.trim(),
          limit: 60,
        });
        setDishResults(data.dishes ?? []);
        setCuisines(data.cuisines ?? []);
      } else {
        const data = await fetchRestaurants({
          city: selectedCity,
          cuisine: cuisineFilter !== "all" ? cuisineFilter : "",
          limit: 40,
        });
        setRestaurants(data.restaurants ?? []);
        setTotalRestaurants(data.total ?? 0);
        setCuisines(data.cuisines ?? []);
      }
    } catch (err) {
      setError(err.message || "Failed to load catalog from backend.");
    } finally {
      setLoading(false);
    }
  }, [isDishSearchMode, activeFilter, cuisineFilter, maxEta, searchQuery, selectedCity]);

  useEffect(() => {
    const timer = window.setTimeout(loadData, 180);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const toggleRestaurantMenu = async (restaurantId) => {
    if (expandedMenus[restaurantId]) {
      setExpandedMenus((prev) => {
        const copy = { ...prev };
        delete copy[restaurantId];
        return copy;
      });
      return;
    }

    setLoadingMenuId(restaurantId);
    try {
      const data = await fetchRestaurantMenu(restaurantId);
      setExpandedMenus((prev) => ({ ...prev, [restaurantId]: data.dishes ?? [] }));
    } catch (err) {
      setError(err.message || "Could not load restaurant menu.");
    } finally {
      setLoadingMenuId(null);
    }
  };

  const getCartQty = (dishId) => cartItems.find((i) => i.dishId === dishId)?.quantity ?? 0;

  const renderDishCard = (dish, restaurantIsOpen, idx = 0) => {
    const qty = getCartQty(dish.id);
    const dietKey = dish.jain_friendly ? "jain" : dish.veg_type;
    const dietInfo = DIET_META[dietKey] ?? DIET_META.veg;
    const dishAllergens = dish.allergens ?? [];
    const conflictingAllergens = dishAllergens.filter((a) =>
      blockedAllergens.includes(normalizeAllergen(a))
    );
    const delayMs = Math.min(idx, 10) * 38;

    return (
      <article
        key={dish.id}
        style={{ animationDelay: `${delayMs}ms` }}
        className={`twiggy-menu-item group flex flex-col justify-between rounded-2xl border p-4 ${
          conflictingAllergens.length > 0
            ? "twiggy-menu-item--alert border-[#ECCFA9] bg-[#FBF0E0]/45"
            : "border-[#E8E1D7] bg-[#FAF7F2] hover:bg-[#FDFBF8]"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                title={dietInfo.label}
                className="inline-flex h-4 w-4 items-center justify-center rounded-[3px] border"
                style={{ borderColor: dietInfo.dotColor }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: dietInfo.dotColor }}
                />
              </span>
              <h3 className="text-[14.5px] font-bold text-[#221912]">{dish.name}</h3>
              <span className="rounded bg-[#F0EBE3] px-1.5 py-0.5 font-mono text-[10px] text-[#746254]">
                {dish.id}
              </span>
              {dish.jain_friendly && (
                <span className="rounded-full bg-[#EAF5ED] px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                  Jain
                </span>
              )}
              {dish.spice_level >= 4 && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-[#FBEAE8] px-2 py-0.5 text-[10.5px] font-semibold text-rose-600">
                  <Flame className="h-3 w-3" />
                  L{dish.spice_level}
                </span>
              )}
            </div>

            <p className="mt-1 text-[12px] text-[#746254]">
              {dish.restaurantName ? `${dish.restaurantName} · ` : ""}
              Prep {dish.prep_minutes} mins · ETA ~{dish.etaMins} mins · ★ {dish.rating}
            </p>

            {dishAllergens.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {dishAllergens.map((allergen) => {
                  const isBlocked = blockedAllergens.includes(normalizeAllergen(allergen));
                  return (
                    <span
                      key={allergen}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                        isBlocked ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {isBlocked && <AlertTriangle className="h-3 w-3" />}
                      {isBlocked
                        ? `Blocked: ${formatAllergenLabel(allergen)}`
                        : formatAllergenLabel(allergen)}
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          <DishThumbnail type={cuisineToThumb(dish.cuisine)} size="sm" />
        </div>

        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#E8E1D7] pt-2.5">
          <span className="text-[15.5px] font-bold text-[#221912]">₹{dish.price}</span>

          {!restaurantIsOpen ? (
            <button
              type="button"
              disabled
              className="cursor-not-allowed rounded-lg bg-[#E7E0D5] px-3.5 py-1.5 text-[12.5px] font-semibold text-[#746254]"
            >
              Closed
            </button>
          ) : qty > 0 ? (
            <div className="inline-flex items-center rounded-lg border border-[#EA6E20] bg-[#FAECE0]">
              <button
                type="button"
                onClick={() => updateCartQuantity(dish.id, -1)}
                aria-label={`Decrease quantity of ${dish.name}`}
                className="rounded-l-lg px-2 py-1 text-[#B84A0C] hover:bg-[#F7E1CB]"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[24px] text-center text-[13px] font-bold text-[#B84A0C]">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => addToCart(dish, 1)}
                aria-label={`Increase quantity of ${dish.name}`}
                className="rounded-r-lg px-2 py-1 text-[#B84A0C] hover:bg-[#F7E1CB]"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => addToCart(dish, 1)}
              className="group/btn inline-flex items-center gap-1 rounded-lg border border-[#EA6E20] bg-[#FDFBF8] px-3.5 py-1.5 text-[12.5px] font-semibold text-[#EA6E20] transition-all hover:-translate-y-0.5 hover:bg-[#EA6E20] hover:text-white hover:shadow-sm"
            >
              <Plus className="h-3.5 w-3.5 transition-transform duration-200 group-hover/btn:rotate-90" />
              Add to Cart
            </button>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-5">
      {/* Search & Filters */}
      <section className="twiggy-card p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#746254]" />
            <label htmlFor="menu-search" className="sr-only">
              Search real restaurants or dishes
            </label>
            <input
              id="menu-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search dishes or restaurants in ${selectedCity}...`}
              className="h-11 w-full rounded-xl border border-[#E8E1D7] bg-[#FAF7F2] pl-10 pr-4 text-[14px] text-[#221912] placeholder:text-[#746254] focus:border-[#EA6E20] focus:bg-[#FDFBF8] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/15"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by cuisine"
              value={cuisineFilter}
              onChange={(e) => setCuisineFilter(e.target.value)}
              className="h-11 rounded-xl border border-[#E8E1D7] bg-[#FDFBF8] px-3 text-[13px] font-medium text-[#4D3E33] focus:border-[#EA6E20] focus:outline-none"
            >
              <option value="all">All Cuisines</option>
              {cuisines.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by delivery time"
              value={maxEta}
              onChange={(e) => setMaxEta(e.target.value)}
              className="h-11 rounded-xl border border-[#E8E1D7] bg-[#FDFBF8] px-3 text-[13px] font-medium text-[#4D3E33] focus:border-[#EA6E20] focus:outline-none"
            >
              <option value="">Any ETA</option>
              <option value="25">Under 25 mins</option>
              <option value="30">Under 30 mins</option>
              <option value="40">Under 40 mins</option>
            </select>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap gap-2" role="group" aria-label="Menu filters">
          {FILTER_PILLS.map((pill) => {
            const active = activeFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setActiveFilter(pill.id)}
                className={`rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors ${
                  active
                    ? "border-[#EA6E20] bg-[#EA6E20] text-white shadow-sm"
                    : "border-[#DDD5C9] bg-[#FDFBF8] text-[#59483C] hover:border-[#EA6E20]/50 hover:text-[#221912]"
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-[#EBC8C4] bg-[#FBEAE8] px-4 py-3 text-[13.5px] text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="twiggy-card flex items-center justify-center gap-2 p-12 text-[#746254]">
          <Loader2 className="h-5 w-5 animate-spin text-[#EA6E20]" />
          <span>Loading real catalog for {selectedCity}...</span>
        </div>
      ) : isDishSearchMode ? (
        <section className="twiggy-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[16px] font-bold text-[#221912]">
              Matching Dishes ({dishResults.length})
            </h2>
            <button
              type="button"
              onClick={() => {
                setActiveFilter("all");
                setSearchQuery("");
                setMaxEta("");
              }}
              className="text-[13px] font-semibold text-[#EA6E20] hover:underline"
            >
              Show all restaurants
            </button>
          </div>
          {dishResults.length === 0 ? (
            <p className="py-8 text-center text-[13.5px] text-[#746254]">
              No matching dishes found in {selectedCity}.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {dishResults.map((dish, idx) => renderDishCard(dish, dish.is_open, idx))}
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-4">
          <p className="text-[13px] font-medium text-[#746254]">
            Showing <strong className="text-[#221912]">{restaurants.length}</strong> of{" "}
            {totalRestaurants} restaurants in {selectedCity}
          </p>

          {restaurants.map((rest, idx) => {
            const menuDishes = expandedMenus[rest.id];
            const isExpanded = Array.isArray(menuDishes);
            const isLoadingMenu = loadingMenuId === rest.id;

            return (
              <section
                key={rest.id}
                style={{ animationDelay: `${Math.min(idx, 8) * 45}ms` }}
                className="twiggy-card twiggy-rest-card p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <DishThumbnail type={cuisineToThumb(rest.cuisine)} size="md" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[16.5px] font-bold text-[#221912]">{rest.name}</h2>
                        <span className="rounded bg-[#F0EBE3] px-1.5 py-0.5 font-mono text-[10.5px] text-[#746254]">
                          {rest.id}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            rest.is_open
                              ? "bg-[#EAF5ED] text-[#1E8248]"
                              : "bg-[#FBEAE8] text-rose-600"
                          }`}
                        >
                          {rest.is_open ? "Open" : "Closed"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[13px] text-[#746254]">
                        {rest.cuisine} · {rest.open_hours} · {rest.dishCount} dishes
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#FCF3EA] px-2.5 py-1 text-[13px] font-semibold text-[#A85610]">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {rest.rating}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#F5F1EB] px-2.5 py-1 text-[13px] font-semibold text-[#59483C]">
                      <Clock className="h-3.5 w-3.5" />~{rest.etaMins} mins
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleRestaurantMenu(rest.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#EA6E20] bg-[#FDFBF8] px-3.5 py-1.5 text-[13px] font-semibold text-[#EA6E20] hover:bg-[#FAECE0]"
                    >
                      {isLoadingMenu ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isExpanded ? (
                        <>
                          Hide Menu <ChevronUp className="h-4 w-4" />
                        </>
                      ) : (
                        <>
                          View Menu <ChevronDown className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="twiggy-menu-expand mt-4 grid grid-cols-1 gap-4 border-t border-[#ECE6DC] pt-4 md:grid-cols-2">
                    {menuDishes.map((dish, dishIdx) =>
                      renderDishCard(dish, rest.is_open, dishIdx)
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
