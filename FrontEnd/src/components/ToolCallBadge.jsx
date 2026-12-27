import { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, Terminal } from "lucide-react";

export default function ToolCallBadge({ tool }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-xl border border-[#E8E1D7] bg-[#F5F1EB] text-[12px]">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left transition-colors hover:bg-[#F0EBE3] rounded-xl"
      >
        <span className="flex items-center gap-2 min-w-0">
          <Terminal className="h-3.5 w-3.5 shrink-0 text-[#EA6E20]" />
          <code className="truncate font-mono font-semibold text-[#221912]">{tool.name}</code>
          <span className="hidden items-center gap-1 rounded-full bg-[#EAF5ED] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#1E8248] sm:inline-flex">
            <CheckCircle2 className="h-3 w-3" />
            {tool.durationMs ?? 120}ms
          </span>
        </span>
        {expanded ? (
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#746254]" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#746254]" />
        )}
      </button>

      {expanded && (
        <div className="space-y-2 border-t border-[#E8E1D7] px-3 py-2.5 font-mono text-[11px] text-[#4D3E33]">
          <div>
            <span className="font-sans text-[10.5px] font-semibold uppercase tracking-wide text-[#746254]">
              Arguments
            </span>
            <pre className="mt-1 overflow-x-auto rounded-lg bg-[#FDFBF8] p-2 border border-[#E8E1D7] leading-relaxed">
              {JSON.stringify(tool.args ?? {}, null, 2)}
            </pre>
          </div>
          {tool.result && (
            <div>
              <span className="font-sans text-[10.5px] font-semibold uppercase tracking-wide text-[#746254]">
                Output
              </span>
              <pre className="mt-1 overflow-x-auto rounded-lg bg-[#FDFBF8] p-2 border border-[#E8E1D7] leading-relaxed">
                {JSON.stringify(tool.result, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
