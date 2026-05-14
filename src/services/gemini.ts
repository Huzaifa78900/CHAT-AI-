import { GoogleGenAI } from "@google/genai";
import { Message } from "../types";

/**
 * Validates the connection to Firestore or verifies that the Gemini API is active
 */
export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      JSON.stringify({
        error: "Missing GEMINI_API_KEY environment variable. Please make sure your API Key is configured in the Settings > Secrets panel of Google AI Studio.",
        status: "API_KEY_MISSING"
      })
    );
  }
  return new GoogleGenAI({ apiKey });
}

/**
 * Generator function to stream responses from Gemini.
 * It manages the conversation history formatting correctly.
 */
export async function* streamAssistantResponse(
  messages: Message[],
  systemInstruction: string,
  modelName: string = "gemini-3-flash-preview"
): AsyncGenerator<string, void, unknown> {
  try {
    const ai = getGeminiClient();

    // Map conversation history to the format required by the GoogleGenAI SDK
    // It takes standard Content array: [{ role: 'user' | 'model', parts: [{ text: '...' }] }]
    const contents = messages.map((msg) => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.text }],
    }));

    // Call generating content stream
    const responseStream = await ai.models.generateContentStream({
      model: modelName,
      contents: contents,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.7,
      },
    });

    for await (const chunk of responseStream) {
      if (chunk.text) {
        yield chunk.text;
      }
    }
  } catch (error) {
    console.error("Gemini API Error in streamAssistantResponse:", error);
    let errorMessage = "Sorry, I had an issue connecting to the Gemini API.";
    
    if (error instanceof Error) {
      errorMessage = error.message;
      try {
        // Check if it's our JSON-formatted missing key error
        const parsed = JSON.parse(error.message);
        if (parsed.error) {
          errorMessage = parsed.error;
        }
      } catch {
        // Not JSON, use native message
        if (error.message.includes("403") || error.message.includes("PERMISSION_DENIED")) {
          errorMessage = "Permission denied. Please check that your Gemini API key in Settings > Secrets is valid and has sufficient permissions.";
        } else if (error.message.includes("429") || error.message.includes("RESOURCE_EXHAUSTED")) {
          errorMessage = "Rate limit reached. If you are on the free tier, thank you for waiting. Consider using a billing-enabled API key in Settings > Secrets.";
        } else if (error.message.includes("400") || error.message.includes("key is invalid")) {
          errorMessage = "Invalid API Key. Please update your Gemini API key in the AI Studio Settings > Secrets panel.";
        }
      }
    }
    
    throw new Error(errorMessage);
  }
}
