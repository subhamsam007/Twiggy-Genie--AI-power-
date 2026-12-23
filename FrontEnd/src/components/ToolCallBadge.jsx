import { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, Terminal } from "lucide-react";

export default function ToolCallBadge({ tool }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-xl border border-[#EAEAEA] bg-[#FAF9F7] text-[12px]">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left transition-colors hover:bg-[#F3F1ED] rounded-xl"
      >
        <span className="flex items-center gap-2 min-w-0">
          <Terminal className="h-3.5 w-3.5 shrink-0 text-[#FC8019]" />
          <code className="truncate font-mono font-semibold text-[#111827]">{tool.name}</code>
          <span className="hidden items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-[#16A34A] sm:inline-flex">
            <CheckCircle2 className="h-3 w-3" />
            {tool.durationMs ?? 120}ms
          </span>
        </span>
        {expanded ? (
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#6B7280]" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#6B7280]" />
        )}
      </button>

      {expanded && (
        <div className="space-y-2 border-t border-[#EAEAEA] px-3 py-2.5 font-mono text-[11px] text-[#374151]">
          <div>
            <span className="font-sans text-[10.5px] font-semibold uppercase tracking-wide text-[#6B7280]">
              Arguments
            </span>
            <pre className="mt-1 overflow-x-auto rounded-lg bg-white p-2 border border-[#EAEAEA] leading-relaxed">
              {JSON.stringify(tool.args ?? {}, null, 2)}
            </pre>
          </div>
          {tool.result && (
            <div>
              <span className="font-sans text-[10.5px] font-semibold uppercase tracking-wide text-[#6B7280]">
                Output
              </span>
              <pre className="mt-1 overflow-x-auto rounded-lg bg-white p-2 border border-[#EAEAEA] leading-relaxed">
                {JSON.stringify(tool.result, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
