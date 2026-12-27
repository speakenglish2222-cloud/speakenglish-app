"use client";

import { useState, useRef } from "react";

type Msg = { role: "user" | "ai"; text: string };

export default function SpeakPage() {
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "ai",
      text: "Hi! I'm your English speaking partner. How was your day?",
    },
  ]);
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const recognitionRef = useRef<any>(null);

  // ব্রাউজারের ভয়েস দিয়ে ইংরেজি পড়ে শোনানো
  function speakText(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    // বাংলা টিপ অংশটুকু বাদ দিয়ে শুধু ইংরেজি অংশটুকু পড়বে
    const englishPart = text.split("💡")[0].trim();
    const utter = new SpeechSynthesisUtterance(englishPart);
    utter.lang = "en-US";
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  }

  // মাইক দিয়ে কথা শুনে টেক্সট করা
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
      const reply = data.reply || "Something went wrong.";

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
    <main className="min-h-screen max-w-md mx-auto p-4 pb-28 bg-slate-50 flex flex-col">
      <div className="mb-4">
        <h1 className="text-2xl font-black text-slate-800">
          AI স্পিকিং পার্টনার
        </h1>
        <p className="text-xs text-slate-500 font-semibold">
          মাইকে চাপ দিয়ে ইংরেজিতে কথা বলো
        </p>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto pb-4">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex ${
              m.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-line shadow-sm ${
                m.role === "user"
                  ? "bg-indigo-600 text-white"
                  : "bg-white text-slate-800 border border-slate-200"
              }`}
            >
              {m.text}
              {m.role === "ai" && (
                <button
                  onClick={() => speakText(m.text)}
                  className="block mt-2 text-[11px] font-bold text-indigo-600"
                >
                  🔊 আবার শোনো
                </button>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="text-xs text-slate-400 font-semibold px-2">
            AI ভাবছে...
          </div>
        )}
      </div>

      {/* Input & Mic Bar */}
      <div className="flex items-center gap-2 pt-2">
        <button
          onClick={startListening}
          className={`w-12 h-12 rounded-full flex items-center justify-center text-xl shadow-md shrink-0 transition-all ${
            listening
              ? "bg-rose-500 text-white animate-pulse"
              : "bg-emerald-500 text-white"
          }`}
          title="মাইকে বলো"
        >
          🎤
        </button>

        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && sendMessage()}
          placeholder="লিখো অথবা মাইকে বলো..."
          className="flex-1 bg-white border border-slate-200 rounded-2xl px-4 py-3 text-sm outline-none focus:border-indigo-500"
        />

        <button
          onClick={() => sendMessage()}
          disabled={loading}
          className="px-4 py-3 bg-indigo-600 text-white font-bold text-sm rounded-2xl shrink-0"
        >
          পাঠাও
        </button>
      </div>
    </main>
  );
}
