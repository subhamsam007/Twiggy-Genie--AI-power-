import { Check, CookingPot, Truck } from "lucide-react";
import { ORDER_STEPS } from "../../data/mockData.js";
import { useApp } from "../../context/AppContext.jsx";

const STEP_LABELS = [
  { key: "PLACED", label: "PLACED" },
  { key: "ACCEPTED", label: "ACCEPTED" },
  { key: "PREPARING", label: "PREPARING" },
  { key: "OUT FOR DELIVERY", label: "OUT FOR DELIVERY" },
  { key: "DELIVERED", label: "DELIVERED" },
];

export default function LiveOrderCard() {
  const { liveOrder, setActiveTab } = useApp();

  if (!liveOrder) {
    return (
      <section
        className="twiggy-card flex flex-col justify-center p-5"
        aria-labelledby="live-order-heading"
      >
        <h2 id="live-order-heading" className="text-[16px] font-bold text-[#111827]">
          Live Order Tracking
        </h2>
        <p className="mt-1.5 text-[13.5px] text-[#6B7280]">
          No active orders right now. Orders you place will appear here in real time.
        </p>
        <button
          type="button"
          onClick={() => setActiveTab("menus")}
          className="mt-3 w-fit text-[13px] font-semibold text-[#FC8019] hover:underline"
        >
          Browse restaurants →
        </button>
      </section>
    );
  }

  const activeIndex = Math.max(0, ORDER_STEPS.indexOf(liveOrder.status));
  const orderCode = liveOrder.orderId ?? liveOrder.id;

  return (
    <section
      className="twiggy-card flex flex-col justify-between p-5"
      aria-labelledby="live-order-heading"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FC8019] opacity-60" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#FC8019]" />
              </span>
              <h2 id="live-order-heading" className="text-[16px] font-bold text-[#111827]">
                Live Order Tracking
              </h2>
            </div>
            <p className="mt-1 text-[13px] font-medium text-[#6B7280]">
              {orderCode} - {liveOrder.restaurantName}
            </p>
          </div>

          <div className="text-right">
            <span className="inline-flex items-center rounded-lg bg-[#FFF3E8] px-2.5 py-1 text-[12.5px] font-bold text-[#9A3412]">
              ETA: {liveOrder.etaMins} mins
            </span>
            <p className="mt-1 max-w-[200px] text-[12px] text-[#6B7280]">
              {liveOrder.statusMessage}
            </p>
          </div>
        </div>
      </div>

      {/* Horizontal Timeline */}
      <div className="mt-6 overflow-x-auto pb-1">
        <ol className="flex min-w-[390px] items-start justify-between" aria-label="Order progress">
          {STEP_LABELS.map((step, index) => {
            const isCompleted = index < activeIndex;
            const isActive = index === activeIndex;
            const isLast = index === STEP_LABELS.length - 1;

            let circleIcon = <Check className="h-3.5 w-3.5" strokeWidth={2.5} />;
            if (step.key === "PREPARING") {
              circleIcon = <CookingPot className="h-[18px] w-[18px]" strokeWidth={2} />;
            } else if (step.key === "OUT FOR DELIVERY") {
              circleIcon = <Truck className="h-4 w-4" strokeWidth={1.9} />;
            }

            return (
              <li key={step.key} className="relative flex flex-1 flex-col items-center text-center">
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-[50%] top-[18px] h-[2.5px] w-full ${
                      index < activeIndex ? "bg-[#FC8019]" : "bg-[#E5E7EB]"
                    }`}
                  />
                )}

                <span
                  className={`relative z-10 flex items-center justify-center rounded-full transition-all ${
                    isActive
                      ? "h-10 w-10 -mt-0.5 bg-[#FC8019] text-white shadow-[0_0_0_5px_rgba(252,128,25,0.18)]"
                      : isCompleted
                        ? "h-8 w-8 mt-0.5 bg-[#FC8019] text-white"
                        : "h-8 w-8 mt-0.5 bg-[#F3F4F6] text-[#9CA3AF]"
                  }`}
                >
                  {circleIcon}
                </span>

                <span
                  className={`mt-2.5 text-[10px] font-semibold leading-tight tracking-wide ${
                    isActive
                      ? "text-[#FC8019] font-bold"
                      : isCompleted
                        ? "text-[#4B5563]"
                        : "text-[#6B7280]"
                  }`}
                >
                  {step.label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
