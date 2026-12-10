export interface EssayAIProvider {
  generateJson(
    prompt: string,
    options: { timeoutMs: number },
  ): Promise<{ rawText: string; modelName: string }>;
}

export class EssayAIProviderError extends Error {
  readonly statusCode?: number;
  readonly retryable: boolean;

  constructor(
    message: string,
    options: { statusCode?: number; retryable: boolean },
  ) {
    super(message);
    this.name = "EssayAIProviderError";
    this.statusCode = options.statusCode;
    this.retryable = options.retryable;
  }
}

export function createGeminiEssayProvider(): EssayAIProvider {
  return {
    async generateJson(prompt, { timeoutMs }) {
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        throw new EssayAIProviderError(
          "مفتاح GEMINI_API_KEY غير مهيأ في البيئة",
          { retryable: false },
        );
      }

      const modelName =
        process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const res = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.2,
            },
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const retryable = res.status !== 401 && res.status !== 403;
          throw new EssayAIProviderError(
            `فشل استدعاء Gemini برمز الحالة ${res.status}`,
            { statusCode: res.status, retryable },
          );
        }

        const data = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const rawText =
          data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";

        if (!rawText) {
          throw new EssayAIProviderError("استجابة فارغة من Gemini", {
            retryable: true,
          });
        }

        return { rawText, modelName };
      } catch (error) {
        if (error instanceof EssayAIProviderError) {
          throw error;
        }
        throw new EssayAIProviderError(
          error instanceof Error ? error.message : "خطأ في الاتصال بمزوّد AI",
          { retryable: true },
        );
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
