import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const MODEL = "gemini-3.5-flash-lite";

const ai = new GoogleGenAI({
  apiKey: process.env.GOOGLE_GENAI_API_KEY,
});

export const ans = async () => {
  const response = await ai.models.generateContent({
    model: 'gemini-3.5-flash-lite',
    contents: 'about non veg  in 100 words',
  });
  console.log(response.text)

}
