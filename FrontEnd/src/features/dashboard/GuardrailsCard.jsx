import { ShieldCheck } from "lucide-react";
import { DIET_META } from "../../data/mockData.js";
import { useApp } from "../../context/AppContext.jsx";

function formatList(items) {
  return items
    .map((item) =>
      item
        .split(" ")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ")
    )
    .join(", ");
}

export default function GuardrailsCard() {
  const { userProfile } = useApp();
  const dietInfo = DIET_META[userProfile.diet] ?? DIET_META.veg;
  const allergens = userProfile.allergens ?? [];

  return (
    <section
      className="twiggy-card twiggy-card-lift flex flex-1 flex-col justify-between p-5"
      aria-labelledby="guardrails-heading"
    >
      <div className="flex items-start gap-2">
        <ShieldCheck className="mt-0.5 h-[19px] w-[19px] shrink-0 text-[#EA6E20]" strokeWidth={2.2} />
        <h2 id="guardrails-heading" className="text-[15.5px] font-bold leading-snug text-[#221912]">
          Safety &amp; Guardrails Active
        </h2>
      </div>

      <ul className="mt-4 space-y-3 text-[13.5px]">
        <li className="leading-snug">
          <p className="text-[#221912]">
            <strong className="font-semibold">Allergen Filter:</strong>{" "}
            <span className="font-medium text-[#1E8248]">
              {allergens.length > 0 ? "Active" : "Standby"}
            </span>
          </p>
          <p className="mt-0.5 text-[12.5px] text-[#746254]">
            {allergens.length > 0
              ? `(${formatList(allergens)} blocked)`
              : "(No allergens blocked)"}
          </p>
        </li>

        <li className="text-[#221912]">
          <strong className="font-semibold">Budget Check:</strong>{" "}
          <span className="text-[#59483C]">₹{userProfile.budget} limit</span>
        </li>

        <li className="text-[#221912]">
          <strong className="font-semibold">Diet Enforcement:</strong>{" "}
          <span className="text-[#59483C]">{dietInfo.strictLabel}</span>
        </li>
      </ul>
    </section>
  );
}
