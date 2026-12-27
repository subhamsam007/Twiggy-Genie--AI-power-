import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
} from "lucide-react";
import DishThumbnail from "../../components/DishThumbnail.jsx";
import { cuisineToThumb, DIET_META } from "../../data/mockData.js";
import { useApp } from "../../context/AppContext.jsx";

export default function MyCartPage() {
  const {
    userProfile,
    cartItems,
    cartCount,
    guardrails,
    updateCartQuantity,
    removeFromCart,
    previewOrder,
    placeOrder,
    setActiveTab,
  } = useApp();

  const [previewData, setPreviewData] = useState(null);
  const [confirmHighValue, setConfirmHighValue] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);

  const deliveryFee = guardrails.subtotal === 0 || guardrails.subtotal >= 299 ? 0 : 25;
  const gst = Math.round(guardrails.subtotal * 0.05);
  const grandTotal = guardrails.subtotal + deliveryFee + gst;
  const dietLabel = (DIET_META[userProfile.diet] ?? DIET_META.veg).label;

  const openPreview = async () => {
    setPreviewing(true);
    setConfirmHighValue(false);
    try {
      const data = await previewOrder({});
      setPreviewData(data);
    } finally {
      setPreviewing(false);
    }
  };

  const confirmOrder = async () => {
    if (!previewData?.confirmationId) return;
    setPlacing(true);
    try {
      const order = await placeOrder({
        confirmationId: previewData.confirmationId,
        confirmHighValue,
        clearCartLocal: true,
      });
      setPreviewData(null);
      setConfirmHighValue(false);
      setPlacedOrder(order);
    } finally {
      setPlacing(false);
    }
  };

  if (placedOrder) {
    return (
      <section className="twiggy-card mx-auto max-w-[560px] p-8 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#EAF5ED] text-[#1E8248]">
          <CheckCircle2 className="h-8 w-8" />
        </span>
        <h2 className="mt-4 text-[22px] font-extrabold text-[#221912]">Order Placed Safely!</h2>
        <p className="mt-1.5 text-[14px] text-[#746254]">
          <strong>{placedOrder.orderId}</strong> from {placedOrder.restaurantName} · ₹
          {placedOrder.total}
        </p>
        <p className="mt-1 text-[13px] font-medium text-[#1E8248]">
          Estimated arrival: ~{placedOrder.etaMins} mins
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setPlacedOrder(null);
              setActiveTab("dashboard");
            }}
            className="rounded-xl bg-[#EA6E20] px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-[#D85E16]"
          >
            Track Live Order
          </button>
          <button
            type="button"
            onClick={() => {
              setPlacedOrder(null);
              setActiveTab("menus");
            }}
            className="rounded-xl border border-[#DDD5C9] bg-[#FDFBF8] px-5 py-2.5 text-[14px] font-semibold text-[#4D3E33] hover:bg-[#F5F1EB]"
          >
            Explore Menus
          </button>
        </div>
      </section>
    );
  }

  if (cartItems.length === 0) {
    return (
      <section className="twiggy-card mx-auto max-w-[540px] p-10 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FAECE0] text-[#EA6E20]">
          <ShoppingBag className="h-7 w-7" />
        </span>
        <h2 className="mt-4 text-[20px] font-bold text-[#221912]">Your cart is empty</h2>
        <p className="mt-1.5 text-[14px] text-[#746254]">
          No items added yet. Browse the real restaurant catalog or ask Twiggy Genie AI.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => setActiveTab("menus")}
            className="rounded-xl bg-[#EA6E20] px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-[#D85E16]"
          >
            Explore Menus
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("chat")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EBBF9A] bg-[#FDFBF8] px-5 py-2.5 text-[14px] font-semibold text-[#B84A0C] hover:bg-[#FAECE0]"
          >
            <Sparkles className="h-4 w-4" />
            Ask Genie
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      {/* Guardrail Verification Banner */}
      <section
        className={`rounded-2xl border p-4 ${
          guardrails.allClear
            ? "border-[#C5E0CC] bg-[#EAF5ED]/75"
            : "border-[#ECCFA9] bg-[#FBF0E0]/85"
        }`}
        aria-label="Safety guardrail verification"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {guardrails.allClear ? (
              <ShieldCheck className="h-5 w-5 text-[#1E8248]" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-amber-600" />
            )}
            <span className="text-[14px] font-bold text-[#221912]">
              {guardrails.allClear
                ? "All safety guardrails passed"
                : "Attention: Review guardrail alerts before placing order"}
            </span>
          </div>

          <div className="flex flex-wrap gap-2 text-[12px] font-semibold">
            <span
              className={`rounded-full px-3 py-1 ${
                guardrails.dietSafe
                  ? "border border-[#C5E0CC] bg-[#FDFBF8] text-[#1E8248]"
                  : "bg-rose-100 text-rose-700"
              }`}
            >
              {guardrails.dietSafe ? `Diet Verified (${dietLabel})` : "Diet Conflict"}
            </span>

            <span
              className={`rounded-full px-3 py-1 ${
                guardrails.allergenSafe
                  ? "border border-[#C5E0CC] bg-[#FDFBF8] text-[#1E8248]"
                  : "bg-rose-100 text-rose-700"
              }`}
            >
              {guardrails.allergenSafe
                ? "Allergen-Free"
                : `Blocked Allergen (${guardrails.flaggedAllergens.length})`}
            </span>

            <span
              className={`rounded-full px-3 py-1 ${
                guardrails.withinBudget
                  ? "border border-[#C5E0CC] bg-[#FDFBF8] text-[#1E8248]"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {guardrails.withinBudget
                ? `Within ₹${guardrails.budgetLimit} Budget`
                : `₹${guardrails.overBy} over ₹${guardrails.budgetLimit}`}
            </span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        {/* Itemized Cart */}
        <section className="twiggy-card p-5">
          <div className="flex items-center justify-between border-b border-[#E8E1D7] pb-3.5">
            <h2 className="text-[17px] font-bold text-[#221912]">
              My Cart ({cartCount} {cartCount === 1 ? "Item" : "Items"})
            </h2>
            <span className="text-[13px] font-medium text-[#746254]">
              {cartItems[0]?.restaurantName}
            </span>
          </div>

          <ul className="divide-y divide-[#F1F1F1]">
            {cartItems.map((item) => (
              <li
                key={item.dishId}
                className="flex flex-wrap items-center justify-between gap-4 py-4 sm:flex-nowrap"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  <DishThumbnail type={cuisineToThumb(item.cuisine)} />
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-bold text-[#221912]">
                      {item.name}
                    </p>
                    <p className="text-[12.5px] text-[#746254]">
                      {item.restaurantName} · {item.dishId} · ₹{item.price} each
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-4">
                  <div className="inline-flex items-center rounded-lg border border-[#E8E1D7] bg-[#F5F1EB]">
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(item.dishId, -1)}
                      aria-label={`Decrease quantity of ${item.name}`}
                      className="p-2 text-[#59483C] hover:text-[#221912]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-[26px] text-center text-[13.5px] font-bold text-[#221912]">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(item.dishId, 1)}
                      aria-label={`Increase quantity of ${item.name}`}
                      className="p-2 text-[#59483C] hover:text-[#221912]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <span className="min-w-[54px] text-right text-[14.5px] font-bold text-[#221912]">
                    ₹{item.price * item.quantity}
                  </span>

                  <button
                    type="button"
                    onClick={() => removeFromCart(item.dishId)}
                    aria-label={`Remove ${item.name}`}
                    className="rounded-lg p-1.5 text-[#8F7E70] hover:bg-[#FBEAE8] hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Bill Summary */}
        <section className="twiggy-card flex h-fit flex-col p-5">
          <h3 className="text-[16px] font-bold text-[#221912]">Bill Summary</h3>

          <dl className="mt-4 space-y-2.5 text-[14px]">
            <div className="flex justify-between text-[#59483C]">
              <dt>Item Total</dt>
              <dd className="font-medium text-[#221912]">₹{guardrails.subtotal}</dd>
            </div>
            <div className="flex justify-between text-[#59483C]">
              <dt>Delivery Fee</dt>
              <dd className="font-medium text-[#221912]">
                {deliveryFee === 0 ? (
                  <span className="font-semibold text-[#1E8248]">FREE</span>
                ) : (
                  `₹${deliveryFee}`
                )}
              </dd>
            </div>
            <div className="flex justify-between text-[#59483C]">
              <dt>Taxes &amp; GST (5%)</dt>
              <dd className="font-medium text-[#221912]">₹{gst}</dd>
            </div>
            <div className="flex justify-between border-t border-[#E8E1D7] pt-3 text-[16px] font-extrabold text-[#221912]">
              <dt>To Pay</dt>
              <dd>₹{grandTotal}</dd>
            </div>
          </dl>

          <p className="mt-3 rounded-xl bg-[#F5F1EB] p-3 text-[12.5px] text-[#746254]">
            Delivering to <strong className="text-[#221912]">{userProfile.address}</strong>
          </p>

          {!previewData ? (
            <button
              type="button"
              disabled={previewing}
              onClick={openPreview}
              className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#EA6E20] text-[14.5px] font-semibold text-white shadow-[0_8px_18px_rgba(252,128,25,0.28)] hover:bg-[#D85E16] disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {previewing ? "Checking guardrails..." : "Preview & Place Order"}
            </button>
          ) : (
            <div className="mt-4 rounded-2xl border border-[#EDC29E] bg-[#FCF3EA] p-4">
              <p className="text-[12px] font-bold uppercase tracking-wide text-[#B84A0C]">
                Server Preview · {previewData.confirmationId}
              </p>
              <p className="mt-1 text-[13px] text-[#4D3E33]">
                Confirm placing {cartCount} item(s) for <strong>₹{previewData.total}</strong>.
              </p>
              {previewData.requiresHighValueConfirm && (
                <label className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300 bg-[#FBF0E0] p-2.5 text-[12px] font-medium text-amber-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmHighValue}
                    onChange={(e) => setConfirmHighValue(e.target.checked)}
                    className="mt-0.5 accent-[#FC8019]"
                  />
                  <span>
                    This order exceeds ₹2,000. I explicitly confirm placing this high-value order.
                  </span>
                </label>
              )}
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  disabled={placing || (previewData.requiresHighValueConfirm && !confirmHighValue)}
                  onClick={confirmOrder}
                  className="flex-1 rounded-xl bg-[#EA6E20] py-2 text-[13px] font-semibold text-white hover:bg-[#D85E16] disabled:opacity-60"
                >
                  {placing ? "Placing..." : "Confirm Order"}
                </button>
                <button
                  type="button"
                  disabled={placing}
                  onClick={() => {
                    setPreviewData(null);
                    setConfirmHighValue(false);
                  }}
                  className="rounded-xl border border-[#DDD5C9] bg-[#FDFBF8] px-4 py-2 text-[13px] font-semibold text-[#59483C] hover:bg-[#F0EBE3]"
                >
                  Back
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
