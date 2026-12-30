import { GoogleGenAI } from "@google/genai";

export interface AdaptiveGeminiExercise {
  title: string;
  prompt: string;
  hint?: string;
}

export interface AdaptiveGeminiQuestion {
  questionText: string;
  questionType: "MCQ" | "TRUE_FALSE";
  options: string[];
  correctAnswer: string;
  explanation: string;
  conceptName?: string;
}

export interface AdaptiveGeminiContent {
  summary: string;
  contentType:
    | "REMEDIAL_FOUNDATION"
    | "SIMPLIFIED_PRACTICE"
    | "ENRICHMENT_CHALLENGE";
  simplifiedExplanation?: string;
  alternativeExplanation?: string;
  practicalExamples: string[];
  gradedExercises: AdaptiveGeminiExercise[];
  remedialActivities: string[];
  quickCheckQuestions: AdaptiveGeminiQuestion[];
  enrichmentContent?: string;
  nextStepRecommendation: string;
}

export interface AdaptiveGeminiContext {
  courseTitle: string;
  levelTitle: string;
  lessonTitle: string;
  lessonObjectives?: string | null;
  lessonContent?: string | null;
  targetConcepts: Array<{
    name: string;
    masteryProbability: number;
    status: string;
  }>;
  lessonScorePercentage: number | null;
  ruleAction: string;
  ruleReason: string;
  clusterLabel?: string | null;
  clusterRecommendation?: string | null;
  weakConcepts: string[];
  strongConcepts: string[];
  repeatedMistakes: string[];
  previousProgressPercentage: number;
}

export interface GeminiGenerationResult {
  ok: boolean;
  content?: AdaptiveGeminiContent;
  model?: string;
  error?: string;
}

function getGeminiClient(): { client: GoogleGenAI; model: string } | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  return {
    client: new GoogleGenAI({ apiKey }),
    model,
  };
}

function buildAdaptivePrompt(ctx: AdaptiveGeminiContext): string {
  // لا نرسل أي بيانات شخصية للطالب (الاسم، البريد، الهاتف، المعرف) إلى Gemini.
  return `أنت خبير تعليمي ومساعد تعلم تكيفي داخل منصة تعليمية ذكية.
يجب أن يكون ردك باللغة العربية وبصيغة JSON صالحة فقط بدون أي نص إضافي خارج JSON.

بيانات الدرس والسياق التعليمي:
- الدورة: ${ctx.courseTitle}
- الوحدة/المستوى: ${ctx.levelTitle}
- الدرس: ${ctx.lessonTitle}
- أهداف الدرس: ${ctx.lessonObjectives || "فهم المفاهيم الأساسية للدرس وتطبيقها"}
- ملخص محتوى الدرس: ${(ctx.lessonContent || "").slice(0, 1500) || "غير متوفر نص تفصيلي"}
- نسبة التقدم السابقة في الدورة: ${ctx.previousProgressPercentage}%
- نتيجة الطالب في نشاط/اختبار الدرس: ${ctx.lessonScorePercentage !== null ? `${ctx.lessonScorePercentage}%` : "لم يؤدِ اختباراً للدرس بعد"}
- قرار المحرك التكيفي (Rule-Based): ${ctx.ruleAction}
- سبب القرار: ${ctx.ruleReason}
- نمط التعلم (K-Means): ${ctx.clusterLabel || "غير مصنف بعد"} (${ctx.clusterRecommendation || ""})
- مستويات إتقان المهارات (BKT):
${ctx.targetConcepts.map((c) => `  * ${c.name}: ${Math.round(c.masteryProbability * 100)}% (${c.status})`).join("\n") || "  * لا توجد مهارات مرتبطة"}
- نقاط الضعف: ${ctx.weakConcepts.join("، ") || "لا يوجد"}
- نقاط القوة: ${ctx.strongConcepts.join("، ") || "لا يوجد"}
- الأخطاء المتكررة: ${ctx.repeatedMistakes.join(" | ") || "لا توجد أخطاء مسجلة"}

المطلوب حسب قرار المحرك:
- إذا كان القرار BASIC_EXPLANATION (< 40%): قدم شرحاً تأسيسياً مبسطاً جداً، شرحاً بديلاً، أمثلة تطبيقية واضحة، أنشطة علاجية لنقاط الضعف، و2-3 أسئلة قصيرة لقياس الفهم وإعادة التقييم.
- إذا كان القرار PRACTICE_AND_EXAMPLES (40% - 79%): قدم شرحاً إضافياً للنقاط غير المتقنة، أمثلة تطبيقية متنوعة، تدريبات متدرجة، و2 أسئلة قصيرة لقياس التحسن.
- إذا كان القرار ADVANCED_CHALLENGES (>= 80%): قدم نشاطاً إثرائياً متقدماً وتطبيقاً عملياً يتحدى فهم الطالب في نفس موضوع الدرس، وتوصية للانتقال للدرس التالي.

تأكد أن كل المحتوى مرتبط تماماً بموضوع الدرس الفعلي أعلاه.
أعد JSON بالبنية التالية تماماً:
{
  "summary": "تحليل موجز لحالة الطالب في هذا الدرس",
  "contentType": "REMEDIAL_FOUNDATION" | "SIMPLIFIED_PRACTICE" | "ENRICHMENT_CHALLENGE",
  "simplifiedExplanation": "شرح مبسط للمفاهيم الصعبة",
  "alternativeExplanation": "شرح بديل بطريقة مختلفة",
  "practicalExamples": ["مثال تطبيقي 1", "مثال تطبيقي 2"],
  "gradedExercises": [{"title": "عنوان التمرين", "prompt": "نص التمرين", "hint": "تلميح"}],
  "remedialActivities": ["نشاط علاجي 1"],
  "quickCheckQuestions": [
    {
      "questionText": "نص السؤال",
      "questionType": "MCQ",
      "options": ["خيار 1", "خيار 2", "خيار 3"],
      "correctAnswer": "خيار 1",
      "explanation": "سبب صحة الإجابة",
      "conceptName": "اسم المهارة"
    }
  ],
  "enrichmentContent": "محتوى إثرائي للطلاب المتقدمين أو فارغ",
  "nextStepRecommendation": "توصية تعليمية واضحة للخطوة التالية"
}`;
}

export async function generateAdaptiveLessonContent(
  context: AdaptiveGeminiContext,
  retries = 2,
): Promise<GeminiGenerationResult> {
  const gemini = getGeminiClient();
  if (!gemini) {
    return {
      ok: false,
      error: "GEMINI_API_KEY is not configured in environment.",
    };
  }

  const prompt = buildAdaptivePrompt(context);
  let lastError = "";
  const modelsToTry = Array.from(
    new Set([gemini.model, "gemini-3.8-flash", "gemini-2.0-flash"]),
  );

  for (const modelName of modelsToTry) {
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        const response = await gemini.client.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            temperature: 0.4,
          },
        });

        const rawText = response.text?.trim();
        if (!rawText) {
          lastError = "Empty response from Gemini";
          continue;
        }

        const cleaned = rawText
          .replace(/^```json\s*/i, "")
          .replace(/^```\s*/i, "")
          .replace(/```$/i, "")
          .trim();

        const parsed = JSON.parse(cleaned) as AdaptiveGeminiContent;
        return {
          ok: true,
          content: {
            summary: parsed.summary || "",
            contentType: parsed.contentType || "SIMPLIFIED_PRACTICE",
            simplifiedExplanation: parsed.simplifiedExplanation,
            alternativeExplanation: parsed.alternativeExplanation,
            practicalExamples: Array.isArray(parsed.practicalExamples)
              ? parsed.practicalExamples
              : [],
            gradedExercises: Array.isArray(parsed.gradedExercises)
              ? parsed.gradedExercises
              : [],
            remedialActivities: Array.isArray(parsed.remedialActivities)
              ? parsed.remedialActivities
              : [],
            quickCheckQuestions: Array.isArray(parsed.quickCheckQuestions)
              ? parsed.quickCheckQuestions
              : [],
            enrichmentContent: parsed.enrichmentContent,
            nextStepRecommendation: parsed.nextStepRecommendation || "",
          },
          model: modelName,
        };
      } catch (err: any) {
        lastError = err?.message || "Gemini API request failed";
        if (
          lastError.includes("NOT_FOUND") ||
          lastError.includes("404") ||
          lastError.includes("503") ||
          lastError.includes("UNAVAILABLE")
        ) {
          break; // Try next fallback model
        }
      }
    }
  }

  return {
    ok: false,
    model: gemini.model,
    error: lastError || "Gemini generation failed after retries",
  };
}
