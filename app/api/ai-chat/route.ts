import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { message } = await req.json();
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { reply: "দুঃখিত, এই মুহূর্তে উত্তর দেওয়া যাচ্ছে না। একটু পর আবার চেষ্টা করো।" },
        { status: 500 }
      );
    }

    const prompt = `You are a friendly English speaking partner for a beginner learner from Bangladesh.
User said: "${message}"

Reply naturally in 1-2 short, simple English sentences to keep the conversation going.
If the user made a grammar or spelling mistake, add a very short tip in Bangla on a new line starting with "💡 টিপ:".`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    const data = await res.json();

    if (!res.ok || data.error) {
      return NextResponse.json({
        reply: "দুঃখিত, এই মুহূর্তে উত্তর দেওয়া যাচ্ছে না। একটু পর আবার চেষ্টা করো।",
      });
    }

    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "Sorry, I couldn't respond right now. Please try again!";

    return NextResponse.json({ reply });
  } catch {
    return NextResponse.json(
      { reply: "দুঃখিত, এই মুহূর্তে উত্তর দেওয়া যাচ্ছে না। একটু পর আবার চেষ্টা করো।" },
      { status: 500 }
    );
  }
}
