import ContextSuggestionBanner from "../bonus/ContextSuggestionBanner.jsx";
import AskGenieBar from "./AskGenieBar.jsx";
import CartSummaryCard from "./CartSummaryCard.jsx";
import DietProfileCard from "./DietProfileCard.jsx";
import GuardrailsCard from "./GuardrailsCard.jsx";
import LiveOrderCard from "./LiveOrderCard.jsx";
import RecentOrdersCard from "./RecentOrdersCard.jsx";

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      {/* Bonus: Live Weather & Time-of-Day Context Suggestion */}
      <div className="twiggy-enter">
        <ContextSuggestionBanner />
      </div>

      {/* Top Bento Section: Left DietProfileCard + Right (AskGenieBar + LiveOrder/Guardrails) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[316px_minmax(0,1fr)]">
        <div className="twiggy-enter twiggy-delay-1 flex flex-col">
          <DietProfileCard />
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <div className="twiggy-enter twiggy-delay-2">
            <AskGenieBar />
          </div>

          <div className="grid flex-1 grid-cols-1 gap-6 md:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <div className="twiggy-enter twiggy-delay-3 flex flex-col">
              <LiveOrderCard />
            </div>
            <div className="twiggy-enter twiggy-delay-4 flex flex-col">
              <GuardrailsCard />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Bento Row: Recent Orders & Favorites + Current Cart */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="twiggy-enter twiggy-delay-4 flex flex-col">
          <RecentOrdersCard />
        </div>
        <div className="twiggy-enter twiggy-delay-5 flex flex-col">
          <CartSummaryCard />
        </div>
      </div>
    </div>
  );
}
