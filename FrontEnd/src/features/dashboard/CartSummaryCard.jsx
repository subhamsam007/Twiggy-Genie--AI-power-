import { Sparkles } from "lucide-react";
import { useApp } from "../../context/AppContext.jsx";

export default function CartSummaryCard() {
  const { cartItems, cartCount, guardrails, setActiveTab } = useApp();
  const restaurantName = cartItems[0]?.restaurantName || "";

  return (
    <section
      className="twiggy-card twiggy-card-lift flex flex-1 flex-col justify-between p-5"
      aria-labelledby="cart-summary-heading"
    >
      <div>
        <h2 id="cart-summary-heading" className="text-[16px] font-bold text-[#111827]">
          Current Cart ({cartCount} {cartCount === 1 ? "Item" : "Items"})
        </h2>

        {cartItems.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-[#E5E7EB] bg-[#FAF9F7] px-4 py-7 text-center">
            <p className="text-[13.5px] font-medium text-[#4B5563]">Your cart is empty.</p>
            <p className="mt-0.5 text-[12px] text-[#6B7280]">
              Only items you add will show up here.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("menus")}
              className="mt-2.5 text-[13px] font-semibold text-[#FC8019] hover:underline"
            >
              Browse restaurants →
            </button>
          </div>
        ) : (
          <>
            <div className="mt-3 flex items-center gap-2.5">
              <span className="rounded-md bg-[#FFF3E8] px-2 py-0.5 text-[12px] font-semibold text-[#B45309]">
                {cartCount} {cartCount === 1 ? "item" : "items"}
              </span>
              <span className="truncate text-[14px] font-semibold text-[#111827]">
                {restaurantName}
              </span>
            </div>

            <ul className="mt-3.5 space-y-2.5 text-[14px]">
              {cartItems.slice(0, 3).map((item) => (
                <li key={item.dishId} className="flex items-center justify-between gap-3">
                  <span className="truncate text-[#374151]">
                    {item.name}
                    {item.quantity > 1 && (
                      <span className="ml-1 text-[12px] font-semibold text-[#6B7280]">
                        ×{item.quantity}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 font-medium text-[#111827]">
                    ₹{item.price * item.quantity}
                  </span>
                </li>
              ))}
              {cartItems.length > 3 && (
                <li className="text-[12.5px] text-[#6B7280]">
                  +{cartItems.length - 3} more item(s) in cart
                </li>
              )}
            </ul>

            <div className="mt-4 flex items-center justify-between border-t border-[#EAEAEA] pt-3.5 text-[15px] font-bold text-[#111827]">
              <span>Total</span>
              <span>₹{guardrails.subtotal}</span>
            </div>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={() => setActiveTab(cartItems.length > 0 ? "cart" : "menus")}
        className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FC8019] to-[#F97316] text-[14.5px] font-semibold text-white shadow-[0_8px_18px_rgba(252,128,25,0.3)] transition-all hover:from-[#EA6F0A] hover:to-[#EA580C] active:scale-[0.99]"
      >
        <Sparkles className="h-4 w-4" strokeWidth={2.2} />
        <span>{cartItems.length > 0 ? "Checkout via Genie" : "Explore Menus"}</span>
      </button>
    </section>
  );
}
