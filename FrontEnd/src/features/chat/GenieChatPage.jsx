import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Plus,
  Send,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Trash2,
} from "lucide-react";
import ToolCallBadge from "../../components/ToolCallBadge.jsx";
import { useApp } from "../../context/AppContext.jsx";
import { sendChatMessageApi } from "../../services/api.js";


function renderBoldText(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={idx} className="font-semibold text-[#111827]">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

const QUICK_PROMPTS = [
  "Spicy veg under ₹300, no peanuts",
  "Quick lunch under ₹250",
  "High rating vegetarian",
  "Jain meal under ₹250",
];

export default function GenieChatPage() {
  const {
    userProfile,
    chatMessages,
    setChatMessages,
    pendingPrompt,
    setPendingPrompt,
    cartItems,
    cartCount,
    guardrails,
    addToCart,
    removeFromCart,
    previewOrder,
    placeOrder,
    setActiveTab,
  } = useApp();

  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const bottomRef = useRef(null);
  const streamTimerRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, isStreaming]);

  useEffect(() => {
    return () => {
      if (streamTimerRef.current) window.clearInterval(streamTimerRef.current);
    };
  }, []);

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
    (msgId) => {
      setChatMessages((prev) =>
        prev.map((m) =>
          m.id === msgId && m.orderPreview
            ? { ...m, orderPreview: { ...m.orderPreview, status: "cancelled" } }
            : m
        )
      );
    },
    [setChatMessages]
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

        const data = await sendChatMessageApi(prompt, history);
        const fullText = data?.reply || "Sorry, I could not generate a reply.";
        const toolCalls = Array.isArray(data?.toolCalls) ? data.toolCalls : [];
        const suggestedDishes = Array.isArray(data?.suggestedDishes)
          ? data.suggestedDishes.slice(0, 4)
          : [];

        const words = fullText.split(" ");
        let cursor = 0;

        streamTimerRef.current = window.setInterval(() => {
          cursor += 4;
          const partial = words.slice(0, cursor).join(" ");
          const done = cursor >= words.length;

          setChatMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                  ...m,
                  content: partial,
                  toolCalls,
                  suggestedDishes: done ? suggestedDishes : [],
                }
                : m
            )
          );

          if (done) {
            window.clearInterval(streamTimerRef.current);
            streamTimerRef.current = null;
            setIsStreaming(false);
          }
        }, 40);
      } catch (err) {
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
    [isStreaming, chatMessages, setChatMessages, confirmPreviewOrder]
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
        <div className="flex items-center justify-between border-b border-[#EAEAEA] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#FC8019] to-[#FF9B42] text-white shadow-sm">
              <Sparkles className="h-[18px] w-[18px]" />
            </span>
            <div>
              <h2 className="text-[15.5px] font-bold text-[#111827]">Twiggy Genie AI</h2>
              <p className="text-[12px] font-medium text-[#16A34A]">
                Gemini AI Active · {userProfile.city}
              </p>
            </div>
          </div>

          <span className="rounded-full bg-[#FFF3E8] px-3 py-1 text-[11.5px] font-semibold text-[#C2410C]">
            Budget: ₹{userProfile.budget}
          </span>
        </div>

        {/* Messages */}
        <div className="twiggy-scrollbar flex-1 space-y-4 overflow-y-auto p-5">
          {chatMessages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed ${isUser
                    ? "bg-[#FC8019] text-white shadow-sm"
                    : "border border-[#EAEAEA] bg-[#FCFCFB] text-[#374151]"
                    }`}
                >
                  {isUser ? msg.content : renderBoldText(msg.content || "Thinking with Gemini AI...")}
                </div>

                {!isUser && msg.toolCalls?.length > 0 && (
                  <div className="mt-2 w-full max-w-[85%] space-y-1.5">
                    {msg.toolCalls.map((tool) => (
                      <ToolCallBadge key={tool.id} tool={tool} />
                    ))}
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
                          className="rounded-xl border border-[#EAEAEA] bg-white p-3 shadow-sm"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-bold text-[#111827]">
                                {dish.name}
                              </p>
                              <p className="truncate text-[11.5px] text-[#6B7280]">
                                {restName} · ~{eta} mins · ★ {dish.rating}
                              </p>
                            </div>
                            <span className="shrink-0 text-[13px] font-bold text-[#111827]">
                              ₹{dish.price}
                            </span>
                          </div>

                          <div className="mt-2.5 flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => openPreviewForDish(dish)}
                              className="flex-1 rounded-lg bg-[#FC8019] px-2.5 py-1.5 text-[11.5px] font-semibold text-white hover:bg-[#EA6F0A]"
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
                              className="inline-flex items-center gap-1 rounded-lg border border-[#FC8019] bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-[#FC8019] hover:bg-[#FFF3E8]"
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
                  <div className="mt-2.5 w-full max-w-[85%] rounded-2xl border border-[#F8C496] bg-[#FFF9F4] p-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[12px] font-semibold uppercase tracking-wide text-[#C2410C]">
                          Order Preview · {msg.orderPreview.confirmationId}
                        </p>
                        <p className="mt-0.5 text-[15px] font-bold text-[#111827]">
                          {msg.orderPreview.restaurantName}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#16A34A]">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Verified Safe
                      </span>
                    </div>

                    <ul className="mt-3 space-y-1.5 border-y border-[#F2DFCE] py-2.5 text-[13px]">
                      {msg.orderPreview.items.map((item) => (
                        <li key={item.id} className="flex items-center justify-between">
                          <span className="text-[#374151]">
                            {item.name} ({item.id}) × {item.quantity}
                          </span>
                          <span className="font-semibold text-[#111827]">
                            ₹{item.price * item.quantity}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-3 flex items-center justify-between text-[13.5px]">
                      <span className="text-[#6B7280]">ETA: ~{msg.orderPreview.etaMins} mins</span>
                      <span className="font-bold text-[#111827]">
                        Item Total: ₹{msg.orderPreview.total}
                      </span>
                    </div>

                    {msg.orderPreview.status === "pending" ? (
                      <div className="mt-3.5 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => confirmPreviewOrder(msg.id, msg.orderPreview)}
                          className="flex-1 rounded-xl bg-[#FC8019] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#EA6F0A]"
                        >
                          Yes, place order
                        </button>
                        <button
                          type="button"
                          onClick={() => addToCart(msg.orderPreview.dish, 1)}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#FC8019] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#FC8019] hover:bg-[#FFF3E8]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add to Cart
                        </button>
                        <button
                          type="button"
                          onClick={() => cancelPreviewOrder(msg.id)}
                          className="rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#4B5563] hover:bg-[#F3F4F6]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : msg.orderPreview.status === "confirmed" ? (
                      <div className="mt-3 flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2 text-[12.5px] font-semibold text-[#16A34A]">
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
                      <p className="mt-3 rounded-xl bg-[#F3F4F6] px-3 py-2 text-[12.5px] font-medium text-[#6B7280]">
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
        <div className="border-t border-[#EAEAEA] bg-white p-4">
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={isStreaming}
                onClick={() => submitMessage(chip)}
                className="rounded-full border border-[#E5E7EB] bg-[#FAF9F7] px-3 py-1 text-[11.5px] font-medium text-[#4B5563] hover:border-[#FC8019]/50 hover:text-[#C2410C] disabled:opacity-50"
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
              placeholder='Ask Genie or reply "Yes, place order"...'
              disabled={isStreaming}
              className="h-11 flex-1 rounded-xl border border-[#EAEAEA] bg-[#FCFCFB] px-4 text-[14px] text-[#111827] placeholder:text-[#6B7280] focus:border-[#FC8019] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FC8019]/15"
            />
            <button
              type="submit"
              disabled={isStreaming || !input.trim()}
              aria-label="Send message"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FC8019] text-white shadow-sm hover:bg-[#EA6F0A] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </section>

      {/* Live Mini Cart Drawer */}
      <aside className="twiggy-card hidden h-fit flex-col p-5 xl:flex">
        <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3.5">
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-4 w-4 text-[#FC8019]" />
            <h3 className="text-[15px] font-bold text-[#111827]">Live Cart</h3>
          </div>
          <span className="rounded-full bg-[#FFF3E8] px-2.5 py-0.5 text-[11.5px] font-bold text-[#C2410C]">
            {cartCount} items
          </span>
        </div>

        {cartItems.length === 0 ? (
          <p className="py-8 text-center text-[13px] text-[#6B7280]">
            Your cart is empty. Items only appear when you add them.
          </p>
        ) : (
          <>
            <ul className="my-3.5 space-y-2.5">
              {cartItems.map((item) => (
                <li
                  key={item.dishId}
                  className="flex items-start justify-between gap-2 rounded-xl bg-[#FAF9F7] p-2.5 text-[13px]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#111827]">{item.name}</p>
                    <p className="text-[11.5px] text-[#6B7280]">
                      {item.restaurantName} · ×{item.quantity}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="font-semibold text-[#111827]">
                      ₹{item.price * item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.dishId)}
                      aria-label={`Remove ${item.name}`}
                      className="text-[#9CA3AF] hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-between border-t border-[#EAEAEA] pt-3 text-[14.5px] font-bold text-[#111827]">
              <span>Subtotal</span>
              <span>₹{guardrails.subtotal}</span>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab("cart")}
              className="mt-3.5 h-10 w-full rounded-xl bg-[#FC8019] text-[13.5px] font-semibold text-white hover:bg-[#EA6F0A]"
            >
              Open Full Cart
            </button>
          </>
        )}
      </aside>
    </div>
  );
}
