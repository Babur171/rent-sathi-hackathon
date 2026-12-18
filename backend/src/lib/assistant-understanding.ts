import { GoogleGenAI } from "@google/genai";
import { env } from "./env.js";

export type AssistantUnderstanding = {
  dayOffset: number | null;
  hour: number | null;
  minute: number | null;
  durationMinutes: number | null;
  budget: number | null;
  depositIncluded: boolean | null;
  city: string | null;
  delivery: boolean | null;
};

export async function understandAssistantMessage(
  messages: string[],
): Promise<AssistantUnderstanding | null> {
  if (!env.GEMINI_API_KEY || messages.length === 0) return null;

  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: `
You extract rental request details from a conversation.

Understand English, Urdu, Roman Urdu, Hindi, and mixed-language messages.
Understand meaning, not exact keywords or spelling.

Return ONLY valid JSON with these fields:
dayOffset, hour, minute, durationMinutes, budget,
depositIncluded, city, delivery.

Rules:
- Use null when a value is not clearly stated.
- depositIncluded is false when the user says deposit is separate,
  excluded, not included in budget, or will be paid separately.
- depositIncluded is true when the user says deposit is included
  in the budget.
- Do not confuse rental duration with starting time.
- Convert 6 PM to hour 18.
- Convert duration to minutes.
- Do not invent missing details.
- Use the entire conversation to understand short replies.

Conversation:
${messages.map((m, i) => `${i + 1}. ${m}`).join("\n")}
`,
    config: {
      responseMimeType: "application/json",
    },
  });

  try {
    return JSON.parse(response.text ?? "") as AssistantUnderstanding;
  } catch {
    return null;
  }
}