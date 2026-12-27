import { useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { useApp } from "../../context/AppContext.jsx";

const SUGGESTION_CHIPS = [
  "Quick lunch under ₹250",
  "High rating vegetarian",
  "Spicy paneer",
];

export default function AskGenieBar() {
  const { sendPromptToGenie } = useApp();
  const [prompt, setPrompt] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!prompt.trim()) {
      sendPromptToGenie("spicy veg under ₹300, no peanuts, arrives in 30 mins");
      return;
    }
    sendPromptToGenie(prompt);
    setPrompt("");
  };

  return (
    <section className="twiggy-card twiggy-card-lift p-5" aria-labelledby="ask-genie-heading">
      <div className="flex items-center gap-2">
        <Sparkles className="h-[18px] w-[18px] text-[#FC8019]" strokeWidth={2.2} />
        <h2 id="ask-genie-heading" className="text-[16px] font-bold text-[#111827]">
          Ask Genie Anything
        </h2>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-3.5 flex flex-col gap-2 rounded-2xl border border-[#EAEAEA] bg-[#FCFCFB] p-1.5 pl-4 transition-all focus-within:border-[#FC8019] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#FC8019]/15 sm:flex-row sm:items-center"
      >
        <label htmlFor="genie-quick-prompt" className="sr-only">
          Ask Twiggy Genie AI
        </label>
        <input
          id="genie-quick-prompt"
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder='Ask Genie: "spicy veg under ₹300, no peanuts, arrives in 30 mins"...'
          className="h-10 min-w-0 flex-1 bg-transparent text-[14px] text-[#111827] placeholder:text-[#6B7280] focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#FC8019] px-5 text-[14px] font-semibold text-white shadow-[0_4px_12px_rgba(252,128,25,0.28)] transition-all hover:bg-[#EA6F0A] active:scale-[0.98]"
        >
          <span>Ask Genie</span>
          <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
        </button>
      </form>

      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTION_CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => sendPromptToGenie(chip)}
            className="rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-[#374151] transition-colors hover:border-[#FC8019]/50 hover:bg-[#FFF7ED] hover:text-[#C2410C]"
          >
            {chip}
          </button>
        ))}
      </div>
    </section>
  );
}
