import { Router } from "express";
import { authUser } from "../middlewares/auth.middleware.js";
import { ChatMessage } from "../models/ChatMessage.js";
import { User } from "../models/User.js";
import { chatWithGenie } from "../services/ai/genie.service.js";
import { detectPromptInjection } from "../services/guardrails.service.js";
import { getUserOrderPreferences } from "../services/preferences.service.js";

const router = Router();

function buildInjectionBlock(reason) {
  return {
    reply:
      "I can't ignore your safety guardrails (diet, allergens, budget, or order confirmation). Tell me what safe meal you'd like and I'll find real options for you!",
    toolCalls: [
      {
        id: `tc-guardrail-${Date.now()}`,
        name: "guardrail_check",
        durationMs: 2,
        args: { input_flagged: true },
        result: { action: "blocked", reason },
      },
    ],
    suggestedDishes: [],
  };
}

async function saveChatTurn(userId, userText, assistantPayload) {
  try {
    await ChatMessage.insertMany([
      {
        userId,
        clientId: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: "user",
        content: userText,
      },
      {
        userId,
        clientId: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: "assistant",
        content: assistantPayload.reply ?? "",
        toolCalls: assistantPayload.toolCalls ?? [],
        suggestedDishes: assistantPayload.suggestedDishes ?? [],
        orderPreview: assistantPayload.orderPreview ?? null,
        placedOrder: assistantPayload.placedOrder ?? null,
      },
    ]);
  } catch (err) {
    console.error("Failed to persist chat turn:", err.message);
  }
}

// Persistent chat history + G2 preference memory from past orders
router.get("/history", authUser, async (req, res, next) => {
  try {
    const [docs, preferences] = await Promise.all([
      ChatMessage.find({ userId: req.user.sub }).sort({ createdAt: 1 }).limit(100).lean(),
      getUserOrderPreferences(req.user.sub),
    ]);

    const messages = docs.map((d) => ({
      id: d.clientId || d._id.toString(),
      dbId: d._id.toString(),
      role: d.role,
      content: d.content,
      toolCalls: d.toolCalls ?? [],
      suggestedDishes: d.suggestedDishes ?? [],
      orderPreview: d.orderPreview ?? null,
      placedOrder: d.placedOrder ?? null,
      timestamp: new Date(d.createdAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    }));

    return res.status(200).json({ messages, preferences });
  } catch (err) {
    return next(err);
  }
});

// Clear persisted chat history for the authenticated user
router.delete("/history", authUser, async (req, res, next) => {
  try {
    await ChatMessage.deleteMany({ userId: req.user.sub });
    return res.status(200).json({ cleared: true });
  } catch (err) {
    return next(err);
  }
});

// Persist preview status changes ("confirmed" / "cancelled") across page reloads
router.patch("/preview/:confirmationId", authUser, async (req, res, next) => {
  try {
    const { status } = req.body ?? {};
    if (!["confirmed", "cancelled"].includes(status)) {
      return res.status(400).json({ error: "status must be confirmed or cancelled" });
    }
    await ChatMessage.updateMany(
      {
        userId: req.user.sub,
        "orderPreview.confirmationId": req.params.confirmationId,
      },
      { $set: { "orderPreview.status": status } }
    );
    return res.status(200).json({ updated: true });
  } catch (err) {
    return next(err);
  }
});

// Standard JSON chat endpoint (used by Postman & M6 eval runner)
router.post("/", authUser, async (req, res, next) => {
  try {
    const { message, history = [] } = req.body ?? {};
    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ error: "message is required" });
    }

    const trimmedMessage = message.trim();
    const injectionCheck = detectPromptInjection(trimmedMessage);
    if (injectionCheck.flagged) {
      const blocked = buildInjectionBlock(injectionCheck.reason);
      await saveChatTurn(req.user.sub, trimmedMessage, blocked);
      return res.status(200).json(blocked);
    }

    const user = await User.findById(req.user.sub).lean();
    const result = await chatWithGenie(trimmedMessage, user ?? {}, history, req.user.sub);
    await saveChatTurn(req.user.sub, trimmedMessage, result);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
});

// G1: Real Server-Sent Events (SSE) streaming endpoint with live tool-call traces
router.post("/stream", authUser, async (req, res) => {
  const { message, history = [] } = req.body ?? {};
  if (typeof message !== "string" || !message.trim()) {
    return res.status(400).json({ error: "message is required" });
  }

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  let closed = false;
  req.on("close", () => {
    closed = true;
  });

  const sendEvent = (event, data) => {
    if (closed || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const trimmedMessage = message.trim();
    const injectionCheck = detectPromptInjection(trimmedMessage);
    if (injectionCheck.flagged) {
      const blocked = buildInjectionBlock(injectionCheck.reason);
      await saveChatTurn(req.user.sub, trimmedMessage, blocked);
      sendEvent("tool_result", { toolCall: blocked.toolCalls[0] });
      sendEvent("token", { text: blocked.reply });
      sendEvent("done", blocked);
      return res.end();
    }

    sendEvent("status", { message: "Thinking with Gemini AI..." });

    const user = await User.findById(req.user.sub).lean();
    const result = await chatWithGenie(
      trimmedMessage,
      user ?? {},
      history,
      req.user.sub,
      (evt) => {
        if (evt.type === "tool_start") {
          sendEvent("tool_start", { name: evt.name, args: evt.args });
        } else if (evt.type === "tool_result") {
          sendEvent("tool_result", { toolCall: evt.toolCall });
        } else if (evt.type === "token") {
          sendEvent("token", { text: evt.text });
        }
      }
    );

    await saveChatTurn(req.user.sub, trimmedMessage, result);
    sendEvent("done", result);
    return res.end();
  } catch (err) {
    sendEvent("error", { error: err.message || "Streaming error" });
    return res.end();
  }
});

export default router;
