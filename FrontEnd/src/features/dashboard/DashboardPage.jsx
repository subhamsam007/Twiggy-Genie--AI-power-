import ContextSuggestionBanner from "../bonus/ContextSuggestionBanner.jsx";
import AskGenieBar from "./AskGenieBar.jsx";
import CartSummaryCard from "./CartSummaryCard.jsx";
import DietProfileCard from "./DietProfileCard.jsx";
import GuardrailsCard from "./GuardrailsCard.jsx";
import LiveOrderCard from "./LiveOrderCard.jsx";
import RecentOrdersCard from "./RecentOrdersCard.jsx";

export default function DashboardPage() {
  return (
    <div className="space-y-5">
      {/* Bonus: Live Weather & Time-of-Day Context Suggestion */}
      <ContextSuggestionBanner />

      {/* Top Bento Section: Left DietProfileCard + Right (AskGenieBar + LiveOrder/Guardrails) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[310px_minmax(0,1fr)]">
        <DietProfileCard />

        <div className="flex min-w-0 flex-col gap-5">
          <AskGenieBar />

          <div className="grid flex-1 grid-cols-1 gap-5 md:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <LiveOrderCard />
            <GuardrailsCard />
          </div>
        </div>
      </div>

      {/* Bottom Bento Row: Recent Orders & Favorites + Current Cart */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <RecentOrdersCard />
        <CartSummaryCard />
      </div>
    </div>
  );
}
