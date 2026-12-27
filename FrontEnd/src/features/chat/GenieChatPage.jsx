import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Plus,
  Send,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Trash2,
  Volume2,
} from "lucide-react";
import ToolCallBadge from "../../components/ToolCallBadge.jsx";
import { useApp } from "../../context/AppContext.jsx";
import { streamChatMessageApi, streamOrderTrackingApi } from "../../services/api.js";
import { speakText, VoiceMicButton, VoiceReplyToggle } from "../bonus/VoiceControls.jsx";

function formatCountdown(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds ?? 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}


function renderBoldText(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={idx} className="font-semibold text-[#221912]">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

const QUICK_PROMPTS = [
  "Spicy veg under ₹300, no peanuts",
  "Teekha veg khana 300 ke andar, peanut bina",
  "Quick lunch under ₹250",
  "Jain meal under ₹250",
];

export default function GenieChatPage() {
  const {
    userProfile,
    chatMessages,
    setChatMessages,
    preferences,
    clearChatHistory,
    updateChatPreviewStatus,
    liveOrder,
    pendingPrompt,
    setPendingPrompt,
    cartItems,
    setCartItems,
    cartCount,
    guardrails,
    addToCart,
    removeFromCart,
    previewOrder,
    placeOrder,
    reloadUserData,
    setActiveTab,
  } = useApp();

  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [activeToolName, setActiveToolName] = useState("");
  const [streamOrderState, setStreamOrderState] = useState(null);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [voiceLang, setVoiceLang] = useState("en-IN");
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, isStreaming, activeToolName]);

  // G3: Push live order status updates into Genie Chat via SSE
  useEffect(() => {
    const activeOrderId = liveOrder?.orderId;
    if (!activeOrderId || liveOrder.status === "DELIVERED" || liveOrder.status === "CANCELLED") {
      setStreamOrderState(null);
      return undefined;
    }

    const stopStream = streamOrderTrackingApi(
      activeOrderId,
      (payload) => {
        setStreamOrderState(payload);
        if (payload.statusChanged) {
          setChatMessages((prev) => [
            ...prev,
            {
              id: `msg-order-sse-${payload.orderId}-${payload.status}-${Date.now()}`,
              role: "assistant",
              content: `📦 **Live Order Update (${payload.orderId}):** **${payload.status.replaceAll("_", " ")}** — ${payload.statusMessage} (${formatCountdown(payload.remainingSeconds)} left).`,
              timestamp: "Live",
              toolCalls: [],
              suggestedDishes: [],
            },
          ]);
          reloadUserData?.();
        }
      },
      (finalPayload) => {
        setStreamOrderState(finalPayload);
        if (finalPayload?.status === "DELIVERED" || finalPayload?.status === "CANCELLED") {
          reloadUserData?.();
        }
      }
    );

    return () => stopStream();
  }, [liveOrder?.orderId, liveOrder?.status, setChatMessages, reloadUserData]);

  const confirmPreviewOrder = useCallback(
    async (msgId, preview) => {
      try {
        await placeOrder({
          confirmationId: preview.confirmationId,
          confirmHighValue: Boolean(preview.requiresHighValueConfirm),
          clearCartLocal: false,
        });

        setChatMessages((prev) =>
          prev.map((m) =>
            m.id === msgId && m.orderPreview
              ? { ...m, orderPreview: { ...m.orderPreview, status: "confirmed" } }
              : m
          )
        );
        updateChatPreviewStatus(preview.confirmationId, "confirmed");

        setChatMessages((prev) => [
          ...prev,
          {
            id: `msg-confirmed-${Date.now()}`,
            role: "assistant",
            content: `Confirmed! Your order from **${preview.restaurantName}** has been placed. Track live status on your Dashboard.`,
            timestamp: "Now",
            toolCalls: [
              {
                id: `tc-place-${Date.now()}`,
                name: "place_order",
                durationMs: 112,
                args: { confirmation_id: preview.confirmationId },
                result: { status: "PLACED" },
              },
            ],
          },
        ]);
      } catch (err) {
        setChatMessages((prev) => [
          ...prev,
          {
            id: `msg-err-${Date.now()}`,
            role: "assistant",
            content: `Could not place order: ${err.message}`,
            timestamp: "Now",
          },
        ]);
      }
    },
    [placeOrder, setChatMessages]
  );

  const cancelPreviewOrder = useCallback(
    (msgId, confirmationId) => {
      setChatMessages((prev) =>
        prev.map((m) =>
          m.id === msgId && m.orderPreview
            ? { ...m, orderPreview: { ...m.orderPreview, status: "cancelled" } }
            : m
        )
      );
      if (confirmationId) {
        updateChatPreviewStatus(confirmationId, "cancelled");
      }
    },
    [setChatMessages, updateChatPreviewStatus]
  );

  const submitMessage = useCallback(
    async (rawPrompt) => {
      const prompt = rawPrompt.trim();
      if (!prompt || isStreaming) return;

      const userMsg = {
        id: `msg-user-${Date.now()}`,
        role: "user",
        content: prompt,
        timestamp: "Now",
      };

      const isAffirmative = /^(yes|confirm|place order|yes,?\s*place order)/i.test(prompt);
      const pendingMsg = [...chatMessages]
        .reverse()
        .find((m) => m.orderPreview?.status === "pending");

      if (isAffirmative && pendingMsg) {
        setChatMessages((prev) => [...prev, userMsg]);
        setInput("");
        await confirmPreviewOrder(pendingMsg.id, pendingMsg.orderPreview);
        return;
      }

      setInput("");
      setIsStreaming(true);

      const assistantId = `msg-ai-${Date.now()}`;
      setChatMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: assistantId,
          role: "assistant",
          content: "",
          timestamp: "Now",
          toolCalls: [],
          orderPreview: null,
        },
      ]);

      try {
        // Send recent chat history so Gemini remembers previous turns
        const history = chatMessages
          .slice(-8)
          .filter((m) => m.content && m.content.trim())
          .map((m) => ({
            role: m.role === "assistant" ? "assistant" : "user",
            text: m.content,
          }));

        let streamedText = "";
        const data = await streamChatMessageApi(prompt, history, (evt) => {
          if (evt.type === "tool_start") {
            setActiveToolName(evt.data?.name || "tool");
          } else if (evt.type === "tool_result") {
            setActiveToolName("");
            const tc = evt.data?.toolCall;
            if (tc) {
              setChatMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, toolCalls: [...(m.toolCalls ?? []), tc] }
                    : m
                )
              );
            }
          } else if (evt.type === "token") {
            streamedText += evt.data?.text ?? "";
            setChatMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, content: streamedText } : m
              )
            );
          }
        });

        setActiveToolName("");
        const finalText = data?.reply || streamedText || "Sorry, I could not generate a reply.";
        const finalToolCalls = Array.isArray(data?.toolCalls) ? data.toolCalls : [];
        const suggestedDishes = Array.isArray(data?.suggestedDishes)
          ? data.suggestedDishes.slice(0, 4)
          : [];
        const serverPreview = data?.orderPreview ?? null;

        if (Array.isArray(data?.cartItems)) {
          setCartItems(data.cartItems);
        }
        if (data?.placedOrder) {
          reloadUserData?.();
        }

        setChatMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                ...m,
                content: finalText,
                toolCalls: finalToolCalls.length > 0 ? finalToolCalls : m.toolCalls,
                suggestedDishes,
                orderPreview: serverPreview,
              }
              : m
          )
        );
        if (voiceEnabled && finalText) {
          speakText(finalText, voiceLang);
        }
        setIsStreaming(false);
      } catch (err) {
        setActiveToolName("");
        setChatMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: `AI error: ${err.message}` }
              : m
          )
        );
        setIsStreaming(false);
      }
    },
    [isStreaming, chatMessages, setChatMessages, confirmPreviewOrder, setCartItems, reloadUserData, voiceEnabled, voiceLang]
  );

  const openPreviewForDish = async (dish) => {
    const restName = dish.restaurant_name ?? dish.restaurantName;
    try {
      const preview = await previewOrder({
        items: [{ dishId: dish.id, quantity: 1 }],
      });

      setChatMessages((prev) => [
        ...prev,
        {
          id: `msg-preview-${Date.now()}`,
          role: "assistant",
          content: preview.requiresHighValueConfirm
            ? `**${dish.name}** totals **₹${preview.total}** (over ₹2,000). Please confirm below:`
            : `Ready to order **${dish.name}** from **${restName}**? Confirm below:`,
          timestamp: "Now",
          toolCalls: [
            {
              id: `tc-preview-${Date.now()}`,
              name: "preview_order",
              durationMs: 42,
              args: { dish_id: dish.id, quantity: 1 },
              result: {
                confirmation_id: preview.confirmationId,
                total_inr: preview.total,
                guardrails: preview.guardrails,
              },
            },
          ],
          suggestedDishes: [],
          orderPreview: {
            confirmationId: preview.confirmationId,
            restaurantName: preview.restaurantName,
            requiresHighValueConfirm: preview.requiresHighValueConfirm,
            dish: {
              id: dish.id,
              dishId: dish.id,
              name: dish.name,
              restaurantName: preview.restaurantName,
            },
            items: preview.items.map((i) => ({ ...i, id: i.dishId })),
            total: preview.total,
            etaMins: preview.etaMins,
            status: "pending",
          },
        },
      ]);
    } catch (err) {
      setChatMessages((prev) => [
        ...prev,
        {
          id: `msg-guardrail-${Date.now()}`,
          role: "assistant",
          content: `Blocked by safety guardrail: ${err.message}`,
          timestamp: "Now",
          toolCalls: [],
          suggestedDishes: [],
        },
      ]);
    }
  };

  useEffect(() => {
    if (pendingPrompt && !isStreaming) {
      const promptToRun = pendingPrompt;
      setPendingPrompt("");
      submitMessage(promptToRun);
    }
  }, [pendingPrompt, isStreaming, setPendingPrompt, submitMessage]);

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      {/* Chat Window */}
      <section className="twiggy-card flex h-[calc(100vh-150px)] min-h-[540px] flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E8E1D7] px-5 py-3.5">
          <div className="flex items-center gap-3.5">
            <img
              src="/favicon.svg"
              alt="Twiggy Genie AI"
              className="h-14 w-14 shrink-0 rounded-2xl object-contain shadow-[0_6px_16px_-4px_rgba(234,88,12,0.28)]"
            />
            <div>
              <h2 className="text-[17px] font-extrabold text-[#221912]">Twiggy Genie AI</h2>
              <p className="text-[12px] font-medium text-[#1E8248]">
                Gemini AI Active · {userProfile.city}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <VoiceReplyToggle enabled={voiceEnabled} onToggle={() => setVoiceEnabled((v) => !v)} />
            <button
              type="button"
              onClick={() => setVoiceLang((l) => (l === "en-IN" ? "hi-IN" : "en-IN"))}
              title="Toggle voice language between Indian English and Hinglish/Hindi"
              className="hidden h-8 items-center rounded-lg border border-[#E8E1D7] bg-[#FDFBF8] px-2 text-[11px] font-semibold text-[#59483C] hover:bg-[#F5F1EB] sm:inline-flex"
            >
              {voiceLang === "en-IN" ? "EN-IN" : "HI-IN"}
            </button>
            <span className="rounded-full bg-[#FAECE0] px-3 py-1 text-[11.5px] font-semibold text-[#B84A0C]">
              Budget: ₹{userProfile.budget}
            </span>
            <button
              type="button"
              onClick={clearChatHistory}
              title="Clear chat history"
              aria-label="Clear chat history"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E8E1D7] bg-[#FDFBF8] text-[#746254] transition-colors hover:border-[#EBC8C4] hover:bg-[#FBEAE8] hover:text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* G3: Live Order Status Pushed into Chat (SSE) */}
        {liveOrder && liveOrder.status !== "DELIVERED" && liveOrder.status !== "CANCELLED" && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDC29E] bg-[#FCF3EA] px-5 py-2.5 text-[12.5px]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#EA6E20] opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#EA6E20]" />
              </span>
              <span className="truncate font-semibold text-[#221912]">
                {liveOrder.orderId} · {(streamOrderState?.status || liveOrder.status).replaceAll("_", " ")}
              </span>
              <span className="hidden truncate text-[#746254] sm:inline">
                — {streamOrderState?.statusMessage || liveOrder.statusMessage}
              </span>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#FDFBF8] px-2 py-0.5 font-bold tabular-nums text-[#B84A0C] border border-[#F8D0AD]">
              <Clock className="h-3 w-3" />
              {formatCountdown(liveOrder.remainingSeconds)} left
              {liveOrder.prepMinutes && liveOrder.travelMins ? (
                <span className="hidden text-[10.5px] font-medium text-[#746254] md:inline">
                  ({liveOrder.prepMinutes}m+{liveOrder.travelMins}m)
                </span>
              ) : null}
            </span>
          </div>
        )}

        {/* Messages */}
        <div className="twiggy-scrollbar flex-1 space-y-4 overflow-y-auto p-5">
          {chatMessages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <div
                key={msg.id}
                className={`twiggy-msg-enter flex flex-col ${isUser ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed ${isUser
                    ? "bg-[#EA6E20] text-white shadow-sm"
                    : "border border-[#E8E1D7] bg-[#FAF7F2] text-[#4D3E33]"
                    }`}
                >
                  {isUser ? msg.content : renderBoldText(msg.content || "Thinking with Gemini AI...")}
                  {!isUser && msg.content && (
                    <button
                      type="button"
                      onClick={() => speakText(msg.content, voiceLang)}
                      title="Read aloud"
                      aria-label="Read reply aloud"
                      className="ml-2 inline-flex align-middle text-[#8F7E70] hover:text-[#EA6E20]"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {!isUser && msg.toolCalls?.length > 0 && (
                  <div className="mt-2 w-full max-w-[85%] space-y-1.5">
                    {msg.toolCalls.map((tool) => (
                      <ToolCallBadge key={tool.id} tool={tool} />
                    ))}
                  </div>
                )}

                {!isUser &&
                  isStreaming &&
                  activeToolName &&
                  msg.id === chatMessages[chatMessages.length - 1]?.id && (
                    <div className="mt-2 inline-flex items-center gap-2 rounded-xl border border-[#EDC29E] bg-[#FCF3EA] px-3 py-1.5 text-[12px] font-medium text-[#B84A0C]">
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#FDBA74] border-t-[#FC8019]" />
                      <span>
                        Running <code className="font-mono font-semibold">{activeToolName}</code>...
                      </span>
                    </div>
                  )}
                {/* now handle suggested dishes  */}

                {!isUser && msg.suggestedDishes?.length > 0 && (
                  <div className="mt-2.5 grid w-full max-w-[85%] grid-cols-1 gap-2 sm:grid-cols-2">
                    {msg.suggestedDishes.map((dish) => {
                      const restName = dish.restaurant_name ?? dish.restaurantName;
                      const eta = dish.eta_mins ?? dish.etaMins ?? 25;
                      return (
                        <div
                          key={dish.id}
                          className="rounded-xl border border-[#E8E1D7] bg-[#FDFBF8] p-3 shadow-sm"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-bold text-[#221912]">
                                {dish.name}
                              </p>
                              <p className="truncate text-[11.5px] text-[#746254]">
                                {restName} · ~{eta} mins · ★ {dish.rating}
                              </p>
                            </div>
                            <span className="shrink-0 text-[13px] font-bold text-[#221912]">
                              ₹{dish.price}
                            </span>
                          </div>

                          <div className="mt-2.5 flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => openPreviewForDish(dish)}
                              className="flex-1 rounded-lg bg-[#EA6E20] px-2.5 py-1.5 text-[11.5px] font-semibold text-white hover:bg-[#D85E16]"
                            >
                              Order
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                addToCart(
                                  {
                                    dishId: dish.id,
                                    id: dish.id,
                                    name: dish.name,
                                    restaurantName: restName,
                                  },
                                  1
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[#EA6E20] bg-[#FDFBF8] px-2.5 py-1.5 text-[11.5px] font-semibold text-[#EA6E20] hover:bg-[#FAECE0]"
                            >
                              <Plus className="h-3 w-3" />
                              Add
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {!isUser && msg.orderPreview && (
                  <div className="mt-2.5 w-full max-w-[85%] rounded-2xl border border-[#EDC29E] bg-[#FCF3EA] p-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[12px] font-semibold uppercase tracking-wide text-[#B84A0C]">
                          Order Preview · {msg.orderPreview.confirmationId}
                        </p>
                        <p className="mt-0.5 text-[15px] font-bold text-[#221912]">
                          {msg.orderPreview.restaurantName}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF5ED] px-2.5 py-1 text-[11px] font-bold text-[#1E8248]">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Verified Safe
                      </span>
                    </div>

                    <ul className="mt-3 space-y-1.5 border-y border-[#F2DFCE] py-2.5 text-[13px]">
                      {msg.orderPreview.items.map((item) => (
                        <li key={item.id} className="flex items-center justify-between">
                          <span className="text-[#4D3E33]">
                            {item.name} ({item.id}) × {item.quantity}
                          </span>
                          <span className="font-semibold text-[#221912]">
                            ₹{item.price * item.quantity}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-3 flex items-center justify-between text-[13.5px]">
                      <span className="text-[#746254]">ETA: ~{msg.orderPreview.etaMins} mins</span>
                      <span className="font-bold text-[#221912]">
                        Item Total: ₹{msg.orderPreview.total}
                      </span>
                    </div>

                    {msg.orderPreview.status === "pending" ? (
                      <div className="mt-3.5 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => confirmPreviewOrder(msg.id, msg.orderPreview)}
                          className="flex-1 rounded-xl bg-[#EA6E20] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#D85E16]"
                        >
                          Yes, place order
                        </button>
                        <button
                          type="button"
                          onClick={() => addToCart(msg.orderPreview.dish, 1)}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#EA6E20] bg-[#FDFBF8] px-3.5 py-2 text-[13px] font-semibold text-[#EA6E20] hover:bg-[#FAECE0]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add to Cart
                        </button>
                        <button
                          type="button"
                          onClick={() => cancelPreviewOrder(msg.id, msg.orderPreview.confirmationId)}
                          className="rounded-xl border border-[#DDD5C9] bg-[#FDFBF8] px-3.5 py-2 text-[13px] font-semibold text-[#59483C] hover:bg-[#F0EBE3]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : msg.orderPreview.status === "confirmed" ? (
                      <div className="mt-3 flex items-center justify-between rounded-xl bg-[#EAF5ED] px-3 py-2 text-[12.5px] font-semibold text-[#1E8248]">
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4" />
                          Order placed!
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveTab("dashboard")}
                          className="underline"
                        >
                          Track live →
                        </button>
                      </div>
                    ) : (
                      <p className="mt-3 rounded-xl bg-[#F0EBE3] px-3 py-2 text-[12.5px] font-medium text-[#746254]">
                        Preview cancelled.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="border-t border-[#E8E1D7] bg-[#FDFBF8] p-4">
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {preferences?.topDishes?.[0] && (
              <button
                type="button"
                disabled={isStreaming}
                onClick={() =>
                  submitMessage(
                    `Order my usual ${preferences.topDishes[0].name} from ${preferences.topDishes[0].restaurantName}`
                  )
                }
                className="inline-flex items-center gap-1 rounded-full border border-[#EBBF9A] bg-[#FAECE0] px-3 py-1 text-[11.5px] font-semibold text-[#B84A0C] hover:bg-[#F7E1CB] disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3" />
                Your usual: {preferences.topDishes[0].name}
              </button>
            )}
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={isStreaming}
                onClick={() => submitMessage(chip)}
                className="rounded-full border border-[#DDD5C9] bg-[#F5F1EB] px-3 py-1 text-[11.5px] font-medium text-[#59483C] hover:border-[#EA6E20]/50 hover:text-[#B84A0C] disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitMessage(input);
            }}
            className="flex items-center gap-2"
          >
            <label htmlFor="genie-chat-input" className="sr-only">
              Message Genie AI
            </label>
            <input
              id="genie-chat-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder='Ask in English/Hinglish or tap mic to speak...'
              disabled={isStreaming}
              className="h-11 flex-1 rounded-xl border border-[#E8E1D7] bg-[#FAF7F2] px-4 text-[14px] text-[#221912] placeholder:text-[#746254] focus:border-[#EA6E20] focus:bg-[#FDFBF8] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/15"
            />
            <VoiceMicButton
              lang={voiceLang}
              currentText={input}
              disabled={isStreaming}
              onTranscript={(spoken) => {
                setInput(spoken);
              }}
            />
            <button
              type="submit"
              disabled={isStreaming || !input.trim()}
              aria-label="Send message"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EA6E20] text-white shadow-sm hover:bg-[#D85E16] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </section>

      {/* Live Mini Cart Drawer */}
      <aside className="twiggy-card hidden h-fit flex-col p-5 xl:flex">
        <div className="flex items-center justify-between border-b border-[#E8E1D7] pb-3.5">
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-4 w-4 text-[#EA6E20]" />
            <h3 className="text-[15px] font-bold text-[#221912]">Live Cart</h3>
          </div>
          <span className="rounded-full bg-[#FAECE0] px-2.5 py-0.5 text-[11.5px] font-bold text-[#B84A0C]">
            {cartCount} items
          </span>
        </div>

        {cartItems.length === 0 ? (
          <p className="py-8 text-center text-[13px] text-[#746254]">
            Your cart is empty. Items only appear when you add them.
          </p>
        ) : (
          <>
            <ul className="my-3.5 space-y-2.5">
              {cartItems.map((item) => (
                <li
                  key={item.dishId}
                  className="flex items-start justify-between gap-2 rounded-xl bg-[#F5F1EB] p-2.5 text-[13px]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#221912]">{item.name}</p>
                    <p className="text-[11.5px] text-[#746254]">
                      {item.restaurantName} · ×{item.quantity}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="font-semibold text-[#221912]">
                      ₹{item.price * item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.dishId)}
                      aria-label={`Remove ${item.name}`}
                      className="text-[#8F7E70] hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-between border-t border-[#E8E1D7] pt-3 text-[14.5px] font-bold text-[#221912]">
              <span>Subtotal</span>
              <span>₹{guardrails.subtotal}</span>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab("cart")}
              className="mt-3.5 h-10 w-full rounded-xl bg-[#EA6E20] text-[13.5px] font-semibold text-white hover:bg-[#D85E16]"
            >
              Open Full Cart
            </button>
          </>
        )}
      </aside>
    </div>
  );
}
