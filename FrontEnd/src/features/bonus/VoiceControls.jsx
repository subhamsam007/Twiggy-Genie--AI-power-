/**
 * ============================================================================
 * FILE: FrontEnd/src/features/bonus/VoiceControls.jsx
 * ============================================================================
 * WHAT THIS FILE CONTAINS:
 *   Browser-native Voice Ordering controls (Speech-In + Speech-Out) with zero
 *   external dependencies.
 *
 * WHAT THIS FILE IS USED FOR:
 *   Lets users speak their food order in Indian English (`en-IN`) or Hinglish
 *   / Hindi (`hi-IN`) straight into Genie Chat, and hear Genie read replies
 *   aloud.
 *
 * WHAT THIS FILE DOES:
 *   - Exports `speakText(text, lang)` for text-to-speech playback.
 *   - Exports `VoiceMicButton` for starting/stopping live voice transcription.
 *   - Exports `VoiceReplyToggle` to toggle automatic spoken replies.
 * ============================================================================
 */

import { useRef, useState } from "react";
import { Mic, MicOff, Volume2, VolumeX } from "lucide-react";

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

export function VoiceMicButton({ onTranscript, disabled = false, lang = "en-IN" }) {
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);

  if (!SpeechRecognitionImpl) {
    return (
      <button
        type="button"
        disabled
        title="Voice input requires Chrome or Edge"
        aria-label="Voice input unavailable in this browser"
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#EAEAEA] bg-[#F3F4F6] text-[#9CA3AF] cursor-not-allowed"
      >
        <MicOff className="h-4 w-4" />
      </button>
    );
  }

  const toggleListening = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRecognitionImpl();
    recognition.lang = lang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setListening(true);
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        onTranscript?.(transcript);
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={toggleListening}
      aria-label={listening ? "Stop voice ordering" : "Start voice ordering"}
      aria-pressed={listening}
      title={listening ? "Listening... click to stop" : `Speak order (${lang})`}
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-all disabled:opacity-50 ${
        listening
          ? "animate-pulse border-rose-400 bg-rose-50 text-rose-600 shadow-sm"
          : "border-[#EAEAEA] bg-white text-[#4B5563] hover:border-[#FC8019] hover:text-[#FC8019]"
      }`}
    >
      {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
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
          ? "border-[#FC8019] bg-[#FFF3E8] text-[#C2410C]"
          : "border-[#EAEAEA] bg-white text-[#6B7280] hover:bg-[#FAF9F7]"
      }`}
    >
      {enabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
      <span className="hidden sm:inline">{enabled ? "Voice On" : "Voice Off"}</span>
    </button>
  );
}
