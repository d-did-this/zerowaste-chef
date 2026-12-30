import { NextRequest, NextResponse } from "next/server";
import { findMatchingMalaysianIngredient, MALAYSIAN_INGREDIENTS_DB } from "@/utils/malaysianIngredients";

// Active Gemini candidate models in order of priority (handles transient 503 or quota limits)
const CANDIDATE_MODELS = [
  "gemini-3.5-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
];

// Fast Groq Vision models (OpenAI-compatible)
const GROQ_VISION_MODELS = [
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "llama-3.2-11b-vision-preview",
];

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { image, apiKey, provider = "gemini" } = body;

    if (!image) {
      return NextResponse.json({ error: "No image provided" }, { status: 400 });
    }

    // Extract base64 and mime type
    const match = image.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
    const mimeType = match ? match[1] : "image/jpeg";
    const base64Data = match ? match[2] : image;
    const dataUrl = match ? image : `data:${mimeType};base64,${base64Data}`;

    const activeGeminiKey =
      (apiKey ||
        req.headers.get("x-gemini-key") ||
        process.env.GEMINI_API_KEY ||
        "").trim();

    const activeGroqKey =
      (req.headers.get("x-groq-key") ||
        process.env.GROQ_API_KEY ||
        "").trim();

    if (!activeGeminiKey && !activeGroqKey) {
      return NextResponse.json(
        {
          success: false,
          error: "NO_API_KEY",
          message: "No Vision API key found. Please set GROQ_API_KEY or GEMINI_API_KEY in environment variables.",
          suggestedFallback: MALAYSIAN_INGREDIENTS_DB.slice(0, 5),
        },
        { status: 401 }
      );
    }

    const PROMPT = `You are an expert Malaysian culinary inventory and vision AI for the "CincAI" system in Malaysia.
Analyze this kitchen photograph.

STEP 1 - FOOD VALIDATION GATE:
Determine if the primary subject in the photograph is an edible food, cooking ingredient, raw produce (vegetable, fruit, herb, spice), protein (meat, poultry, seafood, eggs), dairy, beverage, or packaged grocery item (sauces, pastes, seasonings, canned goods).
- If the subject is clearly NOT food or cooking ingredient (e.g. laptop, computer, mobile phone, keyboard, shoe, watch, clothing, electronic device, furniture, human face, pet animal, toy, household tool):
  Return strictly:
  {
    "isFood": false,
    "reason": "Clear, friendly explanation of what non-food object was detected (e.g. 'Laptop detected. Please scan fresh produce or kitchen ingredients.')"
  }

STEP 2 - MALAYSIAN CULINARY RECOGNITION (Only if isFood is true):
1. Identify the GENERIC food/ingredient name. DO NOT include commercial brand names, manufacturer logos, or slogans in "name" or "nameMalay" (e.g. for "Habhal's Cap Kipas Udang Kicap Manis", the food name is strictly "Sweet Soy Sauce" and "Kicap Manis", NEVER Udang or Habhal!).
2. Extract the brand name separately into the "brand" field (e.g. "Habhal's Cap Kipas Udang", "Ayam Brand", "Adabi", "Maggi", "Mahsuri", or null if unbranded fresh produce).
3. Set "category" to one of:
   "Vegetables & Greens", "Aromatics & Spices", "Pantry & Seasonings", "Proteins & Seafood", "Citrus & Fruits", "Herbs & Leaves", "Dairy & Bakery", "Grains & Rice".
4. Provide appropriate Malaysian culinary "emoji", "suggestedQuantity" (integer, default 1 or reasonable portion), and "suggestedUnit" (e.g. "biji", "batang", "ikat", "botol", "tin", "kotak", "paket", "kg", "g").
5. Provide a brief "culinaryNote" highlighting common Malaysian dishes (e.g. "Essential aromatic for Rendang, Laksa, and Tom Yam.").

Respond with STRICT JSON only (no markdown, no backticks, no code fence). Format:
{
  "isFood": true,
  "id": "serai",
  "name": "Lemongrass",
  "nameMalay": "Serai",
  "brand": null,
  "emoji": "🌿",
  "category": "Aromatics & Spices",
  "confidence": 98,
  "suggestedQuantity": 3,
  "suggestedUnit": "batang",
  "culinaryNote": "Essential Malaysian aromatic used in Rendang, Tom Yam, and Sambal."
}`;

    let lastError = "";
    let lastStatusCode = 500;

    const formatParsedResult = (rawText: string, engineLabel: string) => {
      const cleanJson = rawText.replace(/```json/g, "").replace(/```/g, "").trim();
      const parsed = JSON.parse(cleanJson);

      if (parsed.isFood === false) {
        return NextResponse.json({
          success: true,
          isFood: false,
          engine: engineLabel,
          reason:
            parsed.reason ||
            "The item scanned does not appear to be an edible food or kitchen ingredient.",
        });
      }

      const queryCandidate = parsed.nameMalay || parsed.name;
      const matchedDb = findMatchingMalaysianIngredient(queryCandidate, parsed.category);
      if (matchedDb) {
        parsed.id = matchedDb.id;
        parsed.emoji = matchedDb.emoji;
        parsed.nameMalay = matchedDb.nameMalay;
        parsed.name = matchedDb.name;
        parsed.category = matchedDb.category;
        parsed.suggestedUnit = parsed.suggestedUnit || matchedDb.defaultUnit;
      }

      return NextResponse.json({
        success: true,
        isFood: true,
        engine: engineLabel,
        data: parsed,
      });
    };

    const tryGroq = async (): Promise<NextResponse | null> => {
      if (!activeGroqKey) return null;
      for (const model of GROQ_VISION_MODELS) {
        try {
          const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${activeGroqKey}`,
            },
            signal: AbortSignal.timeout(8000),
            body: JSON.stringify({
              model,
              temperature: 0.1,
              response_format: { type: "json_object" },
              messages: [
                {
                  role: "user",
                  content: [
                    { type: "text", text: PROMPT },
                    { type: "image_url", image_url: { url: dataUrl } },
                  ],
                },
              ],
            }),
          });

          if (response.ok) {
            const result = await response.json();
            const rawText = result?.choices?.[0]?.message?.content;
            if (rawText) {
              return formatParsedResult(rawText, `Groq Vision AI (${model})`);
            }
          } else {
            lastStatusCode = response.status;
            lastError = await response.text();
            console.warn(`Groq model ${model} returned HTTP ${response.status}:`, lastError.slice(0, 200));
          }
        } catch (err: unknown) {
          lastError = err instanceof Error ? err.message : String(err);
          console.warn(`Failed calling Groq model ${model}:`, lastError);
        }
      }
      return null;
    };

    const tryGemini = async (): Promise<NextResponse | null> => {
      if (!activeGeminiKey) return null;
      for (const model of CANDIDATE_MODELS) {
        try {
          const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${activeGeminiKey}`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              signal: AbortSignal.timeout(8000),
              body: JSON.stringify({
                contents: [
                  {
                    parts: [
                      { text: PROMPT },
                      {
                        inline_data: {
                          mime_type: mimeType,
                          data: base64Data,
                        },
                      },
                    ],
                  },
                ],
                generationConfig: {
                  temperature: 0.1,
                  response_mime_type: "application/json",
                },
              }),
            }
          );

          if (response.ok) {
            const result = await response.json();
            const rawText = result?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (rawText) {
              return formatParsedResult(rawText, `Gemini Vision AI (${model})`);
            }
          } else {
            lastStatusCode = response.status;
            lastError = await response.text();
            console.warn(`Gemini model ${model} returned HTTP ${response.status}:`, lastError.slice(0, 200));
          }
        } catch (err: unknown) {
          lastError = err instanceof Error ? err.message : String(err);
          console.warn(`Failed calling Gemini model ${model}:`, lastError);
        }
      }
      return null;
    };

    // Route order: "groq" tries Groq first then Gemini; "gemini" tries Gemini first then Groq
    const primaryRes = provider === "groq" ? await tryGroq() : await tryGemini();
    if (primaryRes) return primaryRes;

    const fallbackRes = provider === "groq" ? await tryGemini() : await tryGroq();
    if (fallbackRes) return fallbackRes;

    // If all models failed
    return NextResponse.json(
      {
        success: false,
        error: "CLOUD_VISION_FAILED",
        message: "Cloud Vision service is temporarily busy or rate-limited. Please retry in a moment.",
        details: lastError ? lastError.slice(0, 150) : undefined,
      },
      { status: lastStatusCode >= 400 && lastStatusCode < 600 ? lastStatusCode : 503 }
    );
  } catch (error) {
    console.error("Classification route error:", error);
    return NextResponse.json(
      { error: "Internal classification failure" },
      { status: 500 }
    );
  }
}
