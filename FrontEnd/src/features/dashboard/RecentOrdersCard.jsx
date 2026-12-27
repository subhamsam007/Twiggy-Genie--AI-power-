import { ClipboardList } from "lucide-react";
import DishThumbnail from "../../components/DishThumbnail.jsx";
import { cuisineToThumb } from "../../data/mockData.js";
import { useApp } from "../../context/AppContext.jsx";

export default function RecentOrdersCard() {
  const { recentOrders, reorderRecent, setActiveTab } = useApp();
  const displayOrders = recentOrders.slice(0, 3);

  return (
    <section className="twiggy-card twiggy-card-lift flex-1 p-5" aria-labelledby="recent-orders-heading">
      <h2 id="recent-orders-heading" className="text-[16px] font-bold text-[#221912]">
        Recent Orders &amp; Favorites
      </h2>

      {displayOrders.length === 0 ? (
        <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#DDD5C9] bg-[#F5F1EB] px-4 py-8 text-center">
          <ClipboardList className="h-7 w-7 text-[#8F7E70]" strokeWidth={1.7} />
          <p className="mt-2.5 text-[14px] font-semibold text-[#4D3E33]">No orders yet</p>
          <p className="mt-0.5 text-[12.5px] text-[#746254]">
            Add dishes from Explore Menus or ask Genie to place your first order.
          </p>
          <button
            type="button"
            onClick={() => setActiveTab("menus")}
            className="mt-3 rounded-lg bg-[#EA6E20] px-4 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#D85E16]"
          >
            Explore Menus
          </button>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {displayOrders.map((order) => (
            <li
              key={order.orderId}
              className="twiggy-order-row flex flex-wrap items-center justify-between gap-3 p-3.5 sm:flex-nowrap"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3.5">
                <DishThumbnail type={cuisineToThumb(order.cuisine)} />
                <div className="min-w-0">
                  <p className="truncate text-[14.5px] font-semibold text-[#221912]">
                    {order.restaurantName}
                  </p>
                  <p className="truncate text-[13px] text-[#746254]">{order.itemSummary}</p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-3.5 sm:gap-4">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    order.status === "CANCELLED"
                      ? "border-[#EBC8C4] bg-[#FBEAE8] text-rose-700"
                      : order.status === "DELIVERED"
                        ? "border-[#C5E0CC] bg-[#EAF5ED] text-[#1E8248]"
                        : "border-[#EBBF9A] bg-[#FAECE0] text-[#B84A0C]"
                  }`}
                >
                  {order.status.replaceAll("_", " ")}
                </span>

                <span className="twiggy-num min-w-[48px] text-right text-[14px] font-bold text-[#221912]">
                  ₹{order.total}
                </span>

                <button
                  type="button"
                  onClick={() => reorderRecent(order)}
                  className="rounded-lg border border-[#EBBF9A] bg-[#FDFBF8] px-3.5 py-1.5 text-[13px] font-semibold text-[#B84A0C] shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#EA6E20] hover:bg-[#FAECE0] hover:shadow-sm"
                >
                  Reorder
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
