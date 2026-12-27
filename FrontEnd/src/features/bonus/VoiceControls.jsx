/**
 * ============================================================================
 * FILE: FrontEnd/src/features/bonus/VoiceControls.jsx
 * ============================================================================
 * WHAT THIS FILE CONTAINS:
 *   Browser-native Voice Ordering controls (Speech-In + Speech-Out) with zero
 *   external dependencies.
 *
 * WHAT THIS FILE IS USED FOR:
 *   Lets users click the mic once, speak their FULL order in Indian English
 *   (`en-IN`) or Hinglish/Hindi (`hi-IN`), click the mic again to stop,
 *   review/edit the transcript inside the chat input box, and manually click
 *   Send when ready (never auto-submits).
 *
 * WHAT THIS FILE DOES:
 *   - Uses `continuous: true` and `interimResults: true` so pauses don't cut
 *     off after 1-2 words.
 *   - Auto-restarts if the browser temporarily ends the stream before the user
 *     clicks Stop.
 *   - Exports `speakText`, `stopSpeaking`, `VoiceMicButton`, `VoiceReplyToggle`.
 * ============================================================================
 */

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Volume2, VolumeX } from "lucide-react";

const SpeechRecognitionImpl =
  typeof window !== "undefined"
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;

export function stripMarkdownForSpeech(text = "") {
  return text
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .replace(/[#_>]/g, "")
    .replace(/₹/g, "rupees ")
    .replace(/\s+/g, " ")
    .trim();
}

export function speakText(text, lang = "en-IN") {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const clean = stripMarkdownForSpeech(text);
  if (!clean) return;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = lang;
  utterance.rate = 1.02;
  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export function VoiceMicButton({
  currentText = "",
  onTranscript,
  disabled = false,
  lang = "en-IN",
}) {
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  const userStoppedRef = useRef(true);
  const baseTextRef = useRef("");
  const finalTranscriptRef = useRef("");

  useEffect(() => {
    return () => {
      userStoppedRef.current = true;
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  if (!SpeechRecognitionImpl) {
    return (
      <button
        type="button"
        disabled
        title="Voice input requires Chrome or Edge"
        aria-label="Voice input unavailable in this browser"
        className="inline-flex h-11 w-11 shrink-0 cursor-not-allowed items-center justify-center rounded-xl border border-[#DDD2C2] bg-[#E7DDCD] text-[#8F7E70]"
      >
        <Mic className="h-4 w-4" />
      </button>
    );
  }

  const startRecognitionSession = () => {
    const recognition = new SpeechRecognitionImpl();
    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setListening(true);
    };

    recognition.onresult = (event) => {
      let interim = "";
      let sessionFinal = "";

      for (let i = 0; i < event.results.length; i++) {
        const chunk = event.results[i][0]?.transcript ?? "";
        if (event.results[i].isFinal) {
          sessionFinal += `${chunk} `;
        } else {
          interim += chunk;
        }
      }

      const combined = [baseTextRef.current, finalTranscriptRef.current, sessionFinal, interim]
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();

      // Track latest finalized chunk so auto-restart never loses earlier words
      recognition._lastFinal = sessionFinal.trim();
      onTranscript?.(combined);
    };

    recognition.onerror = (event) => {
      // "no-speech" is harmless while user pauses to think — keep listening
      if (event.error === "no-speech") return;
      userStoppedRef.current = true;
      setListening(false);
    };

    recognition.onend = () => {
      // Save whatever was finalized during this segment before any auto-restart
      if (!userStoppedRef.current) {
        try {
          if (recognition._lastFinal) {
            finalTranscriptRef.current = `${finalTranscriptRef.current} ${recognition._lastFinal}`.trim();
          }
          recognitionRef.current = null;
          startRecognitionSession();
        } catch {
          userStoppedRef.current = true;
          setListening(false);
        }
      } else {
        setListening(false);
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const toggleListening = () => {
    if (listening) {
      // User explicitly pressed Stop -> keep full transcript in input box, do NOT submit
      userStoppedRef.current = true;
      setListening(false);
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore stop error
      }
      return;
    }

    // Start fresh continuous recording (preserving any text already typed)
    userStoppedRef.current = false;
    baseTextRef.current = currentText.trim();
    finalTranscriptRef.current = "";
    startRecognitionSession();
  };

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={toggleListening}
      aria-label={
        listening
          ? "Stop recording and review transcript"
          : "Start voice recording"
      }
      aria-pressed={listening}
      title={
        listening
          ? "Recording... tap again to stop and review before sending"
          : `Tap to speak full order (${lang})`
      }
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-all disabled:opacity-50 ${
        listening
          ? "border-rose-500 bg-[#F5DFDD] text-rose-600 ring-2 ring-rose-200"
          : "border-[#DDD2C2] bg-[#F8F3EB] text-[#59483C] hover:border-[#DE6218] hover:text-[#DE6218]"
      }`}
    >
      {listening ? <Square className="h-3.5 w-3.5 fill-current" /> : <Mic className="h-4 w-4" />}
    </button>
  );
}

export function VoiceReplyToggle({ enabled, onToggle }) {
  return (
    <button
      type="button"
      onClick={() => {
        if (enabled) stopSpeaking();
        onToggle();
      }}
      title={enabled ? "Mute spoken AI replies" : "Read AI replies aloud"}
      aria-label={enabled ? "Mute spoken AI replies" : "Enable spoken AI replies"}
      aria-pressed={enabled}
      className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-[11.5px] font-semibold transition-colors ${
        enabled
          ? "border-[#DE6218] bg-[#F5E2CE] text-[#A8400B]"
          : "border-[#DDD2C2] bg-[#F8F3EB] text-[#746254] hover:bg-[#EFE7DA]"
      }`}
    >
      {enabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
      <span className="hidden sm:inline">{enabled ? "Voice On" : "Voice Off"}</span>
    </button>
  );
}
