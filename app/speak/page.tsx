"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";

type Msg = { role: "user" | "ai"; text: string };

const INITIAL_MESSAGE: Msg[] = [
  {
    role: "ai",
    text: "Hi! I'm your English speaking partner. How was your day?",
  },
];

const STORAGE_KEY = "ai_speaking_chat_history";

export default function SpeakPage() {
  const [messages, setMessages] = useState<Msg[]>(INITIAL_MESSAGE);
  const [isLoaded, setIsLoaded] = useState(false);
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [liveMode, setLiveMode] = useState(false);

  const recognitionRef = useRef<any>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const liveModeRef = useRef(false);

  // liveMode এর লেটেস্ট মান ref-এ রাখা যাতে callback-এ কাজ করে
  useEffect(() => {
    liveModeRef.current = liveMode;
  }, [liveMode]);

  // পেজ লোড হলে আগের চ্যাট হিস্ট্রি নিয়ে আসা
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
        }
      }
    } catch {
    } finally {
      setIsLoaded(true);
    }
  }, []);

  // মেসেজ পরিবর্তন হলেই localStorage-এ সেভ করা
  useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {}
  }, [messages, isLoaded]);

  // অটোমেটিক নিচে স্ক্রল
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // ভয়েস লোড করে রাখা
  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
    return () => {
      window.speechSynthesis?.cancel();
      try {
        recognitionRef.current?.stop();
      } catch {}
    };
  }, []);

  function clearChat() {
    const ok = window.confirm("আগের সব কথা মুছে নতুন করে শুরু করবে?");
    if (!ok) return;
    stopLiveMode();
    setMessages(INITIAL_MESSAGE);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }

  function speakText(text: string, onDone?: () => void) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      onDone?.();
      return;
    }
    window.speechSynthesis.cancel();
    const englishPart = text.split("💡")[0].trim();
    const utter = new SpeechSynthesisUtterance(englishPart);

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice =
      voices.find((v) => v.name.includes("Google US English")) ||
      voices.find((v) => v.name.includes("Google UK English Female")) ||
      voices.find((v) => v.name.includes("Samantha")) ||
      voices.find((v) => v.lang === "en-US") ||
      voices[0];

    if (preferredVoice) {
      utter.voice = preferredVoice;
    }

    utter.lang = "en-US";
    utter.rate = 0.92;
    utter.pitch = 1.05;

    utter.onstart = () => setSpeaking(true);
    utter.onend = () => {
      setSpeaking(false);
      onDone?.();
    };
    utter.onerror = () => {
      setSpeaking(false);
      onDone?.();
    };

    window.speechSynthesis.speak(utter);
  }

  function startListening() {
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("তোমার ব্রাউজার ভয়েস ইনপুট সাপোর্ট করছে না। Chrome ব্যবহার করো।");
      setLiveMode(false);
      return;
    }

    try {
      recognitionRef.current?.stop();
    } catch {}

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => {
      setListening(false);
      // লাইভ মোড চালু থাকলে ও নীরবতা এরর হলে আবার শুনতে শুরু করবে
      if (liveModeRef.current) {
        setTimeout(() => {
          if (liveModeRef.current) startListening();
        }, 500);
      }
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
      sendMessage(transcript);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {}
  }

  function startLiveMode() {
    setLiveMode(true);
    liveModeRef.current = true;
    startListening();
  }

  function stopLiveMode() {
    setLiveMode(false);
    liveModeRef.current = false;
    setListening(false);
    setSpeaking(false);
    window.speechSynthesis?.cancel();
    try {
      recognitionRef.current?.stop();
    } catch {}
  }

  async function sendMessage(textToSend?: string) {
    const text = (textToSend ?? input).trim();
    if (!text || loading) return;

    setMessages((prev) => [...prev, { role: "user", text }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json();
      const reply = data.reply || "দুঃখিত, আবার চেষ্টা করো।";

      setMessages((prev) => [...prev, { role: "ai", text: reply }]);
      // AI কথা বলা শেষ করলে যদি লাইভ মোড অন থাকে, তবে অটোমেটিক আবার মাইক অন হবে!
      speakText(reply, () => {
        if (liveModeRef.current) {
          startListening();
        }
      });
    } catch {
      const errMsg = "নেটওয়ার্ক সমস্যা হয়েছে, আবার চেষ্টা করো।";
      setMessages((prev) => [...prev, { role: "ai", text: errMsg }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 max-w-md mx-auto bg-white flex flex-col pb-14">
      {/* হেডার */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-white shrink-0">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            onClick={stopLiveMode}
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-700 font-bold"
          >
            ←
          </Link>
          <div>
            <h1 className="text-base font-bold text-slate-800">
              AI স্পিকিং পার্টনার
            </h1>
            <p className="text-[11px] text-slate-400">
              {liveMode ? "লাইভ কথা চলছে..." : "কথা বলো অথবা ইংরেজিতে লেখো"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={liveMode ? stopLiveMode : startLiveMode}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold active:scale-95 transition ${
              liveMode
                ? "bg-rose-500 text-white"
                : "bg-emerald-500 text-white"
            }`}
          >
            {liveMode ? "⏹ বন্ধ করো" : "📞 লাইভ কল"}
          </button>

          <button
            onClick={clearChat}
            className="px-2 py-1.5 rounded-full bg-slate-100 text-slate-600 text-xs font-medium active:scale-95 transition"
            title="নতুন চ্যাট শুরু করো"
          >
            🗑️
          </button>
        </div>
      </header>

      {/* লাইভ কল মোড চালু থাকলে বড় অ্যানিমেটেড বৃত্ত দেখাবে (ChatGPT-র মতো) */}
      {liveMode ? (
        <div className="flex-1 flex flex-col items-center justify-center px-6 bg-gradient-to-b from-slate-50 to-white">
          <div
            className={`w-44 h-44 rounded-full flex items-center justify-center transition-all duration-300 shadow-lg ${
              speaking
                ? "bg-emerald-500 scale-110 animate-pulse"
                : listening
                ? "bg-sky-500 scale-105 animate-pulse"
                : loading
                ? "bg-amber-400 animate-spin"
                : "bg-slate-200"
            }`}
          >
            <div className="w-36 h-36 rounded-full bg-white flex flex-col items-center justify-center text-center p-2">
              <span className="text-4xl mb-1">
                {speaking ? "🔊" : listening ? "🎙️" : loading ? "⏳" : "🎓"}
              </span>
              <span className="text-xs font-bold text-slate-700">
                {speaking
                  ? "আমি বলছি..."
                  : listening
                  ? "শুনছি, বলো..."
                  : loading
                  ? "ভাবছি..."
                  : "প্রস্তুত"}
              </span>
            </div>
          </div>

          <p className="mt-8 text-center text-sm text-slate-600 max-w-xs line-clamp-3">
            {messages[messages.length - 1]?.text}
          </p>

          <button
            onClick={stopLiveMode}
            className="mt-10 px-6 py-3 rounded-full bg-rose-500 text-white text-sm font-bold shadow-md active:scale-95 transition"
          >
            কল শেষ করে চ্যাটে ফিরো
          </button>
        </div>
      ) : (
        /* সাধারণ চ্যাট এরিয়া */
        <>
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex ${
                  m.role === "user" ? "justify-end" : "justify-start gap-2"
                }`}
              >
                {m.role === "ai" && (
                  <div className="w-7 h-7 rounded-full bg-emerald-500 flex items-center justify-center text-white text-xs shrink-0 mt-1">
                    🎓
                  </div>
                )}
                <div
                  className={`max-w-[82%] px-4 py-2.5 text-sm whitespace-pre-line leading-relaxed ${
                    m.role === "user"
                      ? "bg-slate-100 text-slate-800 rounded-3xl rounded-br-md"
                      : "bg-white text-slate-800"
                  }`}
                >
                  {m.text}
                  {m.role === "ai" && (
                    <button
                      onClick={() => speakText(m.text)}
                      className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600"
                    >
                      🔊 শোনো
                    </button>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-400 px-1">
                <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center animate-pulse">
                  🎓
                </span>
                চিন্তা করছি...
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* রাউন্ডেড ইনপুট বার */}
          <div className="px-3 py-2 bg-white shrink-0">
            <div className="flex items-center gap-2 bg-slate-100 rounded-full px-2 py-1.5">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                placeholder="ইংরেজিতে লেখো বা মাইকে বলো..."
                className="flex-1 bg-transparent px-3 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400"
              />

              <button
                onClick={startListening}
                className={`w-10 h-10 rounded-full flex items-center justify-center text-base shrink-0 transition-all ${
                  listening
                    ? "bg-rose-500 text-white animate-pulse"
                    : "bg-white text-slate-700 shadow-sm"
                }`}
                title="মাইকে বলো"
              >
                🎤
              </button>

              {input.trim() && (
                <button
                  onClick={() => sendMessage()}
                  disabled={loading}
                  className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center text-sm font-bold shrink-0"
                  title="পাঠাও"
                >
                  ↑
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
