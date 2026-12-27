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
  const [loading, setLoading] = useState(false);
  const recognitionRef = useRef<any>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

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
      // কিছু না হলে ডিফল্ট মেসেজই থাকবে
    } finally {
      setIsLoaded(true);
    }
  }, []);

  // মেসেজ পরিবর্তন হলেই localStorage-এ সেভ করা
  useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // স্টোরেজ পূর্ণ থাকলে ইগনোর করবে
    }
  }, [messages, isLoaded]);

  // নতুন মেসেজ এলে অটোমেটিক নিচে স্ক্রল করবে
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // ব্রাউজারের ভয়েস লোড করে রাখা
  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  function clearChat() {
    const ok = window.confirm("আগের সব কথা মুছে নতুন করে শুরু করবে?");
    if (!ok) return;
    window.speechSynthesis?.cancel();
    setMessages(INITIAL_MESSAGE);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }

  function speakText(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const englishPart = text.split("💡")[0].trim();
    const utter = new SpeechSynthesisUtterance(englishPart);

    // ব্রাউজারের সবচেয়ে ন্যাচারাল ও পরিষ্কার ভয়েস বেছে নেওয়া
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
    utter.rate = 0.92; // একটু ধীর ও পরিষ্কার
    utter.pitch = 1.05; // একটু সফট ও ন্যাচারাল টোন
    window.speechSynthesis.speak(utter);
  }

  function startListening() {
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("তোমার ব্রাউজার ভয়েস ইনপুট সাপোর্ট করছে না। Chrome ব্যবহার করো।");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
      sendMessage(transcript);
    };

    recognitionRef.current = recognition;
    recognition.start();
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
      speakText(reply);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: "নেটওয়ার্ক সমস্যা হয়েছে, আবার চেষ্টা করো।" },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 max-w-md mx-auto bg-white flex flex-col pb-14">
      {/* ক্লিন হেডার */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-white shrink-0">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-700 font-bold"
          >
            ←
          </Link>
          <div>
            <h1 className="text-base font-bold text-slate-800">
              AI স্পিকিং পার্টনার
            </h1>
            <p className="text-[11px] text-slate-400">
              কথা বলো অথবা ইংরেজিতে লেখো
            </p>
          </div>
        </div>

        <button
          onClick={clearChat}
          className="px-2.5 py-1.5 rounded-full bg-slate-100 text-slate-600 text-xs font-medium active:scale-95 transition"
          title="নতুন চ্যাট শুরু করো"
        >
          🗑️ মুছুন
        </button>
      </header>

      {/* স্ক্রল করা যায় এমন চ্যাট এরিয়া */}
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
    </div>
  );
}
