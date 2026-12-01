import { GoogleGenAI, Type } from '@google/genai';
import type { RecipeItem, RecipeTranslation } from '../src/types.ts';

const LANGUAGE_NAMES: Record<string, string> = {
  de: 'German',
  en: 'English',
  fr: 'French',
  es: 'Spanish',
  it: 'Italian',
  ja: 'Japanese',
  ar: 'Arabic',
  tr: 'Turkish',
  pt: 'Portuguese',
  ko: 'Korean',
  zh: 'Simplified Chinese',
  hi: 'Hindi',
};

export async function translateRecipeWithGemini(
  recipe: RecipeItem,
  targetLanguage: string
): Promise<RecipeTranslation> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const targetName = LANGUAGE_NAMES[targetLanguage] || targetLanguage;
  const payload = {
    title: recipe.title,
    summary: recipe.summary,
    ingredients: recipe.ingredients,
    steps: recipe.steps,
  };

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Translate this culinary recipe faithfully into ${targetName} (language code: ${targetLanguage}). Preserve all quantities, units (adapt unit words naturally to ${targetName}), step numbers, and durations. Keep culinary authenticity.\n\n${JSON.stringify(payload)}`,
    config: {
      systemInstruction:
        'You are a professional culinary translator. Output strictly valid JSON matching the requested schema.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          summary: { type: Type.STRING },
          ingredients: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                amount: { type: Type.STRING },
                unit: { type: Type.STRING },
              },
              required: ['name', 'amount', 'unit'],
            },
          },
          steps: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                stepNumber: { type: Type.INTEGER },
                instruction: { type: Type.STRING },
                durationMinutes: { type: Type.INTEGER },
              },
              required: ['stepNumber', 'instruction'],
            },
          },
        },
        required: ['title', 'summary', 'ingredients', 'steps'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Omit<
    RecipeTranslation,
    'language'
  >;

  return {
    language: targetLanguage,
    title: parsed.title || recipe.title,
    summary: parsed.summary || recipe.summary,
    ingredients: Array.isArray(parsed.ingredients) ? parsed.ingredients : recipe.ingredients,
    steps: Array.isArray(parsed.steps) ? parsed.steps : recipe.steps,
  };
}
