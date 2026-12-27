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
        <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#CFC2AF] bg-[#EFE7DA] px-4 py-8 text-center">
          <ClipboardList className="h-7 w-7 text-[#8F7E70]" strokeWidth={1.7} />
          <p className="mt-2.5 text-[14px] font-semibold text-[#4D3E33]">No orders yet</p>
          <p className="mt-0.5 text-[12.5px] text-[#746254]">
            Add dishes from Explore Menus or ask Genie to place your first order.
          </p>
          <button
            type="button"
            onClick={() => setActiveTab("menus")}
            className="mt-3 rounded-lg bg-[#DE6218] px-4 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#C95212]"
          >
            Explore Menus
          </button>
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-[#F1F1F1]">
          {displayOrders.map((order) => (
            <li
              key={order.orderId}
              className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-2 last:pb-1 sm:flex-nowrap"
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

              <div className="flex shrink-0 items-center gap-4 sm:gap-5">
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

                <span className="min-w-[46px] text-right text-[14px] font-semibold text-[#221912]">
                  ₹{order.total}
                </span>

                <button
                  type="button"
                  onClick={() => reorderRecent(order)}
                  className="rounded-lg border border-[#E2AE82] bg-[#F8F3EB] px-3.5 py-1.5 text-[13px] font-semibold text-[#A8400B] transition-colors hover:bg-[#F5E2CE]"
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
