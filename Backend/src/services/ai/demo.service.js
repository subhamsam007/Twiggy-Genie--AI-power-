import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const MODEL = "gemini-3.5-flash-lite";

const ai = new GoogleGenAI({
  apiKey: process.env.GOOGLE_GENAI_API_KEY,
});

// export const ans = async (content) => {
//   const response = await ai.models.generateContent({
//     model: 'gemini-3.5-flash-lite',
//     contents: content,
//   });
//   console.log(response.text)

// } 
