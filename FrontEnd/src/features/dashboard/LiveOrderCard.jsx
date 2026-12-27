import { useState } from "react";
import { Check, Clock, CookingPot, Truck, X } from "lucide-react";
import { ORDER_STEPS } from "../../data/mockData.js";
import { useApp } from "../../context/AppContext.jsx";

const STEP_LABELS = [
  { key: "PLACED", label: "PLACED" },
  { key: "ACCEPTED", label: "ACCEPTED" },
  { key: "PREPARING", label: "PREPARING" },
  { key: "OUT_FOR_DELIVERY", label: "OUT FOR DELIVERY" },
  { key: "DELIVERED", label: "DELIVERED" },
];

function formatCountdown(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds ?? 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function LiveOrderCard() {
  const { liveOrder, cancelOrder, setActiveTab } = useApp();
  const [cancelling, setCancelling] = useState(false);

  if (!liveOrder) {
    return (
      <section
        className="twiggy-card twiggy-card-lift flex flex-1 flex-col justify-center p-5"
        aria-labelledby="live-order-heading"
      >
        <h2 id="live-order-heading" className="text-[16px] font-bold text-[#221912]">
          Live Order Tracking
        </h2>
        <p className="mt-1.5 text-[13.5px] text-[#746254]">
          No active orders right now. Orders you place will track live with exact prep + delivery ETA.
        </p>
        <button
          type="button"
          onClick={() => setActiveTab("menus")}
          className="mt-3 w-fit text-[13px] font-semibold text-[#DE6218] hover:underline"
        >
          Browse restaurants →
        </button>
      </section>
    );
  }

  const activeIndex = Math.max(0, ORDER_STEPS.indexOf(liveOrder.status));
  const isDelivered = liveOrder.status === "DELIVERED";
  const canCancel = ["PLACED", "ACCEPTED", "PREPARING"].includes(liveOrder.status);
  const orderCode = liveOrder.orderId ?? liveOrder.id;
  const remainingSeconds = liveOrder.remainingSeconds ?? 0;
  const progressPct = liveOrder.progressPct ?? 0;

  const onCancel = async () => {
    setCancelling(true);
    try {
      await cancelOrder(orderCode);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <section
      className="twiggy-card twiggy-card-lift flex flex-1 flex-col justify-between p-5"
      aria-labelledby="live-order-heading"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              {!isDelivered ? (
                <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#DE6218] opacity-60" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#DE6218]" />
                </span>
              ) : (
                <span className="inline-flex h-2.5 w-2.5 rounded-full bg-[#1F7A44]" aria-hidden="true" />
              )}
              <h2 id="live-order-heading" className="text-[16px] font-bold text-[#221912]">
                Live Order Tracking
              </h2>
            </div>
            <p className="mt-1 text-[13px] font-medium text-[#746254]">
              {orderCode} - {liveOrder.restaurantName}
              {liveOrder.prepMinutes && liveOrder.travelMins ? (
                <span className="ml-1.5 text-[11.5px] text-[#8F7E70]">
                  ({liveOrder.etaMins}m = {liveOrder.prepMinutes}m prep + {liveOrder.travelMins}m travel)
                </span>
              ) : null}
            </p>
          </div>

          <div className="text-right">
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12.5px] font-bold tabular-nums ${
                isDelivered
                  ? "bg-[#E1EFE4] text-[#1F7A44]"
                  : "bg-[#F5E2CE] text-[#8D3409]"
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {isDelivered ? "Delivered" : `${formatCountdown(remainingSeconds)} left`}
            </span>
            <p className="mt-1 max-w-[220px] text-[12px] text-[#746254]">
              {liveOrder.statusMessage}
            </p>
          </div>
        </div>

        {/* Smooth Progress Bar */}
        <div className="mt-3.5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5DAC9]">
            <div
              className={`h-full rounded-full transition-all duration-1000 ease-linear ${
                isDelivered ? "bg-[#1F7A44]" : "bg-[#DE6218]"
              }`}
              style={{ width: `${Math.max(4, progressPct)}%` }}
            />
          </div>
          <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[#746254]">
            <span>{progressPct}% complete</span>
            <div className="flex items-center gap-3">
              {liveOrder.nextStageLabel && (
                <span className="tabular-nums">
                  {liveOrder.nextStageLabel} in {formatCountdown(liveOrder.nextStageInSeconds)}
                </span>
              )}
              {canCancel && (
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={onCancel}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E2B8B4] bg-[#F5DFDD] px-2 py-0.5 text-[11px] font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60"
                >
                  <X className="h-3 w-3" />
                  {cancelling ? "Cancelling..." : "Cancel"}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Horizontal Timeline */}
      <div className="mt-4 overflow-x-auto pb-1">
        <ol className="flex min-w-[390px] items-start justify-between" aria-label="Order progress">
          {STEP_LABELS.map((step, index) => {
            const isCompleted = index < activeIndex || (isDelivered && index === activeIndex);
            const isActive = index === activeIndex && !isDelivered;
            const isLast = index === STEP_LABELS.length - 1;

            let circleIcon = <Check className="h-3.5 w-3.5" strokeWidth={2.5} />;
            if (step.key === "PREPARING") {
              circleIcon = <CookingPot className="h-[18px] w-[18px]" strokeWidth={2} />;
            } else if (step.key === "OUT_FOR_DELIVERY") {
              circleIcon = <Truck className="h-4 w-4" strokeWidth={1.9} />;
            }

            return (
              <li key={step.key} className="relative flex flex-1 flex-col items-center text-center">
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-[50%] top-[18px] h-[2.5px] w-full transition-colors duration-500 ${
                      index < activeIndex ? (isDelivered ? "bg-[#1F7A44]" : "bg-[#DE6218]") : "bg-[#DFD4C2]"
                    }`}
                  />
                )}

                <span
                  className={`relative z-10 flex items-center justify-center rounded-full transition-all duration-300 ${
                    isActive
                      ? "h-10 w-10 -mt-0.5 bg-[#DE6218] text-white shadow-[0_0_0_5px_rgba(252,128,25,0.18)]"
                      : isCompleted
                        ? `h-8 w-8 mt-0.5 text-white ${isDelivered ? "bg-[#1F7A44]" : "bg-[#DE6218]"}`
                        : "h-8 w-8 mt-0.5 bg-[#E7DDCD] text-[#8F7E70]"
                  }`}
                >
                  {circleIcon}
                </span>

                <span
                  className={`mt-2.5 text-[10px] font-semibold leading-tight tracking-wide ${
                    isActive
                      ? "text-[#DE6218] font-bold"
                      : isCompleted
                        ? isDelivered
                          ? "text-[#1F7A44]"
                          : "text-[#59483C]"
                        : "text-[#746254]"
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
