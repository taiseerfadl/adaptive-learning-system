/** @jest-environment node */

import { toStudentSafeQuestion } from "@/lib/question-bank/sanitize";
import {
  createQuestionInputSchema,
  essayDisplayDataSchema,
  fillBlankAnswerKeySchema,
  fillBlankGradingConfigSchema,
  multipleChoiceAnswerKeySchema,
  multipleChoiceDisplayDataSchema,
  questionListFiltersSchema,
  trueFalseDisplayDataSchema,
  updateQuestionInputSchema,
  validateQuestionContent,
} from "@/lib/validators/question-bank-schema";

describe("question-bank validators", () => {
  describe("multiple_choice", () => {
    const validInput = {
      prompt: "  ما هي عاصمة المملكة العربية السعودية؟  ",
      displayData: {
        options: [
          { id: "opt_1", label: "الرياض" },
          { id: "opt_2", label: "جدة" },
          { id: "opt_3", label: "الدمام" },
        ],
        shuffleable: true,
      },
      answerKey: {
        correctOptionId: "opt_1",
      },
    };

    it("accepts valid multiple_choice question and trims strings", () => {
      const result = validateQuestionContent("multiple_choice", validInput);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.prompt).toBe("ما هي عاصمة المملكة العربية السعودية؟");
      }
    });

    it("rejects fewer than 2 options", () => {
      const result = validateQuestionContent("multiple_choice", {
        ...validInput,
        displayData: {
          options: [{ id: "opt_1", label: "الرياض" }],
          shuffleable: false,
        },
      });
      expect(result.success).toBe(false);
    });

    it("rejects more than 8 options", () => {
      const options = Array.from({ length: 9 }, (_, i) => ({
        id: `opt_${i + 1}`,
        label: `خيار ${i + 1}`,
      }));
      const result = validateQuestionContent("multiple_choice", {
        ...validInput,
        displayData: { options, shuffleable: true },
      });
      expect(result.success).toBe(false);
    });

    it("rejects duplicate option IDs", () => {
      const result = validateQuestionContent("multiple_choice", {
        ...validInput,
        displayData: {
          options: [
            { id: "opt_1", label: "الرياض" },
            { id: "opt_1", label: "جدة" },
          ],
          shuffleable: true,
        },
      });
      expect(result.success).toBe(false);
    });

    it("rejects correctOptionId not present in options", () => {
      const result = validateQuestionContent("multiple_choice", {
        ...validInput,
        answerKey: { correctOptionId: "opt_999" },
      });
      expect(result.success).toBe(false);
    });

    it("rejects empty/whitespace-only option label after trimming", () => {
      const result = validateQuestionContent("multiple_choice", {
        ...validInput,
        displayData: {
          options: [
            { id: "opt_1", label: "   " },
            { id: "opt_2", label: "جدة" },
          ],
          shuffleable: true,
        },
      });
      expect(result.success).toBe(false);
    });
  });

  describe("true_false", () => {
    it("accepts valid true_false question", () => {
      const result = validateQuestionContent("true_false", {
        prompt: "الشمس تشرق من الشرق",
        displayData: {},
        answerKey: { correct: true },
      });
      expect(result.success).toBe(true);
    });

    it("rejects non-boolean answerKey.correct", () => {
      const result = validateQuestionContent("true_false", {
        prompt: "الشمس تشرق من الشرق",
        displayData: {},
        answerKey: { correct: "true" },
      });
      expect(result.success).toBe(false);
    });

    it("rejects extra fields in true_false displayData", () => {
      const parsed = trueFalseDisplayDataSchema.safeParse({ extra: 123 });
      expect(parsed.success).toBe(false);
    });
  });

  describe("fill_blank", () => {
    const validInput = {
      prompt: "أكمل الفراغات التالية:",
      displayData: {
        template: "تقع مدينة {{blank_1}} في وسط {{blank_2}}.",
        blanksCount: 2,
      },
      answerKey: {
        blanks: [
          { index: 1, accepted: ["الرياض"], caseSensitive: false },
          { index: 2, accepted: ["المملكة", "السعودية"], caseSensitive: false },
        ],
      },
      gradingConfig: {
        trimWhitespace: true,
        normalizeArabic: true,
      },
    };

    it("accepts valid fill_blank question with optional gradingConfig", () => {
      const result = validateQuestionContent("fill_blank", validInput);
      expect(result.success).toBe(true);

      const withoutConfig = validateQuestionContent("fill_blank", {
        prompt: validInput.prompt,
        displayData: validInput.displayData,
        answerKey: validInput.answerKey,
      });
      expect(withoutConfig.success).toBe(true);
    });

    it("rejects when blanksCount does not match template placeholders", () => {
      const result = validateQuestionContent("fill_blank", {
        ...validInput,
        displayData: {
          template: "تقع مدينة {{blank_1}} في المملكة.",
          blanksCount: 2,
        },
      });
      expect(result.success).toBe(false);
    });

    it("rejects when template skips a blank index", () => {
      const result = validateQuestionContent("fill_blank", {
        ...validInput,
        displayData: {
          template: "تقع مدينة {{blank_1}} في {{blank_3}}.",
          blanksCount: 2,
        },
      });
      expect(result.success).toBe(false);
    });

    it("rejects when answerKey.blanks has duplicate or out-of-range index", () => {
      const result = validateQuestionContent("fill_blank", {
        ...validInput,
        answerKey: {
          blanks: [
            { index: 1, accepted: ["الرياض"], caseSensitive: false },
            { index: 1, accepted: ["السعودية"], caseSensitive: false },
          ],
        },
      });
      expect(result.success).toBe(false);
    });

    it("rejects when answerKey.blanks length differs from blanksCount", () => {
      const result = validateQuestionContent("fill_blank", {
        ...validInput,
        answerKey: {
          blanks: [{ index: 1, accepted: ["الرياض"], caseSensitive: false }],
        },
      });
      expect(result.success).toBe(false);
    });
  });

  describe("matching", () => {
    const validInput = {
      prompt: "صل كل دولة بعاصمتها:",
      displayData: {
        leftItems: [
          { id: "l1", label: "السعودية" },
          { id: "l2", label: "مصر" },
        ],
        rightItems: [
          { id: "r1", label: "الرياض" },
          { id: "r2", label: "القاهرة" },
        ],
      },
      answerKey: {
        pairs: { l1: "r1", l2: "r2" },
      },
    };

    it("accepts valid matching question", () => {
      const result = validateQuestionContent("matching", validInput);
      expect(result.success).toBe(true);
    });

    it("rejects duplicate IDs in leftItems or rightItems", () => {
      const dupLeft = validateQuestionContent("matching", {
        ...validInput,
        displayData: {
          ...validInput.displayData,
          leftItems: [
            { id: "l1", label: "السعودية" },
            { id: "l1", label: "مصر" },
          ],
        },
      });
      expect(dupLeft.success).toBe(false);

      const dupRight = validateQuestionContent("matching", {
        ...validInput,
        displayData: {
          ...validInput.displayData,
          rightItems: [
            { id: "r1", label: "الرياض" },
            { id: "r1", label: "القاهرة" },
          ],
        },
      });
      expect(dupRight.success).toBe(false);
    });

    it("rejects when pairs does not cover all leftItems", () => {
      const result = validateQuestionContent("matching", {
        ...validInput,
        answerKey: { pairs: { l1: "r1" } },
      });
      expect(result.success).toBe(false);
    });

    it("rejects when pairs references unknown leftId or rightId", () => {
      const badRight = validateQuestionContent("matching", {
        ...validInput,
        answerKey: { pairs: { l1: "r1", l2: "r999" } },
      });
      expect(badRight.success).toBe(false);

      const badLeft = validateQuestionContent("matching", {
        ...validInput,
        answerKey: { pairs: { l1: "r1", l2: "r2", l999: "r1" } },
      });
      expect(badLeft.success).toBe(false);
    });
  });

  describe("ordering", () => {
    const validInput = {
      prompt: "رتب الخطوات التالية:",
      displayData: {
        items: [
          { id: "s1", label: "التحليل" },
          { id: "s2", label: "التصميم" },
          { id: "s3", label: "التنفيذ" },
        ],
      },
      answerKey: {
        correctOrder: ["s1", "s2", "s3"],
      },
    };

    it("accepts valid ordering question", () => {
      const result = validateQuestionContent("ordering", validInput);
      expect(result.success).toBe(true);
    });

    it("rejects duplicate item IDs", () => {
      const result = validateQuestionContent("ordering", {
        ...validInput,
        displayData: {
          items: [
            { id: "s1", label: "التحليل" },
            { id: "s1", label: "التصميم" },
          ],
        },
        answerKey: { correctOrder: ["s1", "s1"] },
      });
      expect(result.success).toBe(false);
    });

    it("rejects duplicate IDs in correctOrder", () => {
      const result = validateQuestionContent("ordering", {
        ...validInput,
        answerKey: { correctOrder: ["s1", "s1", "s2"] },
      });
      expect(result.success).toBe(false);
    });

    it("rejects when correctOrder omits an item or includes unknown ID", () => {
      const omitted = validateQuestionContent("ordering", {
        ...validInput,
        answerKey: { correctOrder: ["s1", "s2"] },
      });
      expect(omitted.success).toBe(false);

      const unknown = validateQuestionContent("ordering", {
        ...validInput,
        answerKey: { correctOrder: ["s1", "s2", "s999"] },
      });
      expect(unknown.success).toBe(false);
    });
  });

  describe("essay", () => {
    const validInput = {
      prompt: "اشرح أهمية التعلم التكيفي في التعليم الحديث.",
      displayData: {
        maxLength: 1500,
        guidelines: "اذكر ثلاث فوائد مع أمثلة تطبيقية.",
      },
      answerKey: {
        sampleAnswer:
          "يساعد التعلم التكيفي على تخصيص المسار التعليمي وفق مستوى كل متعلم...",
      },
      gradingConfig: {
        rubricVersion: 1,
        criteria: [
          {
            name: "وضوح الفكرة",
            maxPoints: 5,
            description: "ترابط الأفكار ووضوح الصياغة",
          },
          {
            name: "الأمثلة التطبيقية",
            maxPoints: 5,
            description: "تقديم أمثلة واقعية دقيقة",
          },
        ],
      },
    };

    it("accepts valid essay question", () => {
      const result = validateQuestionContent("essay", validInput);
      expect(result.success).toBe(true);
    });

    it("rejects essay question without gradingConfig", () => {
      const result = validateQuestionContent("essay", {
        prompt: validInput.prompt,
        displayData: validInput.displayData,
        answerKey: validInput.answerKey,
      });
      expect(result.success).toBe(false);
    });

    it("rejects essay when total rubric points exceed 1000", () => {
      const result = validateQuestionContent("essay", {
        ...validInput,
        gradingConfig: {
          rubricVersion: 1,
          criteria: [
            { name: "معيار 1", maxPoints: 600, description: "وصف 1" },
            { name: "معيار 2", maxPoints: 500, description: "وصف 2" },
          ],
        },
      });
      expect(result.success).toBe(false);
    });

    it("rejects duplicate criterion names in essay rubric", () => {
      const result = validateQuestionContent("essay", {
        ...validInput,
        gradingConfig: {
          rubricVersion: 1,
          criteria: [
            { name: "الوضوح", maxPoints: 5, description: "وصف 1" },
            { name: "الوضوح", maxPoints: 5, description: "وصف 2" },
          ],
        },
      });
      expect(result.success).toBe(false);
    });
  });

  describe("strict schemas & forbidden answer keys in displayData", () => {
    it("rejects unknown extra fields in displayData, answerKey, and gradingConfig", () => {
      expect(
        multipleChoiceDisplayDataSchema.safeParse({
          options: [
            { id: "a", label: "أ" },
            { id: "b", label: "ب" },
          ],
          shuffleable: true,
          unexpectedField: "nope",
        }).success,
      ).toBe(false);

      expect(
        multipleChoiceAnswerKeySchema.safeParse({
          correctOptionId: "a",
          extraKey: 123,
        }).success,
      ).toBe(false);

      expect(
        fillBlankAnswerKeySchema.safeParse({
          blanks: [{ index: 1, accepted: ["test"], caseSensitive: false }],
          extraKey: true,
        }).success,
      ).toBe(false);

      expect(
        fillBlankGradingConfigSchema.safeParse({
          trimWhitespace: true,
          unknownFlag: true,
        }).success,
      ).toBe(false);

      expect(
        essayDisplayDataSchema.safeParse({
          maxLength: 500,
          guidelines: "اكتب بوضوح",
          extra: "x",
        }).success,
      ).toBe(false);
    });

    it.each([
      "isCorrect",
      "correct",
      "answer",
      "correctOptionId",
      "solution",
    ])(
      "explicitly rejects forbidden key '%s' at top level or nested inside displayData",
      (forbiddenKey) => {
        const topLevelResult = validateQuestionContent("true_false", {
          prompt: "سؤال تجريبي",
          displayData: { [forbiddenKey]: true },
          answerKey: { correct: true },
        });
        expect(topLevelResult.success).toBe(false);
        if (!topLevelResult.success) {
          expect(topLevelResult.error.issues[0].message).toContain(
            forbiddenKey,
          );
        }

        const nestedResult = validateQuestionContent("multiple_choice", {
          prompt: "سؤال تجريبي",
          displayData: {
            options: [
              { id: "1", label: "أ", [forbiddenKey]: true },
              { id: "2", label: "ب" },
            ],
            shuffleable: true,
          },
          answerKey: { correctOptionId: "1" },
        });
        expect(nestedResult.success).toBe(false);
        if (!nestedResult.success) {
          expect(nestedResult.error.issues[0].message).toContain(forbiddenKey);
        }
      },
    );
  });

  describe("create, update & filter schemas", () => {
    it("validates createQuestionInputSchema, allows multi-course primary concepts, and rejects duplicate conceptId", () => {
      const valid = createQuestionInputSchema.safeParse({
        type: "true_false",
        difficulty: "easy",
        bloomLevel: "remember",
        prompt: "الأرض كروية",
        displayData: {},
        answerKey: { correct: true },
        concepts: [
          { conceptId: 1, isPrimary: true },
          { conceptId: 2, isPrimary: true },
        ],
      });
      expect(valid.success).toBe(true);

      const duplicateConcept = createQuestionInputSchema.safeParse({
        type: "true_false",
        difficulty: "easy",
        prompt: "الأرض كروية",
        displayData: {},
        answerKey: { correct: true },
        concepts: [
          { conceptId: 1, isPrimary: true },
          { conceptId: 1, isPrimary: false },
        ],
      });
      expect(duplicateConcept.success).toBe(false);
    });

    it("rejects forbidden keys in updateQuestionInputSchema displayData", () => {
      const res = updateQuestionInputSchema.safeParse({
        displayData: { isCorrect: true },
      });
      expect(res.success).toBe(false);
    });

    it("parses questionListFiltersSchema with defaults", () => {
      const res = questionListFiltersSchema.parse({ type: "essay" });
      expect(res.page).toBe(1);
      expect(res.pageSize).toBe(20);
    });
  });

  describe("toStudentSafeQuestion", () => {
    it("returns a new whitelisted object with only type, prompt, and displayData", () => {
      const unsafeInput = {
        id: 42,
        type: "essay" as const,
        prompt: "ناقش أثر الذكاء الاصطناعي.",
        displayData: {
          maxLength: 1000,
          guidelines: "التزم بالحياد العلمي",
        },
        explanation: "شرح سري للمؤلف",
        answerKey: {
          sampleAnswer: "إجابة نموذجية سرية",
        },
        gradingConfig: {
          rubricVersion: 1,
          criteria: [
            { name: "التحليل", maxPoints: 10, description: "عمق التحليل" },
          ],
        },
        sampleAnswer: "تسريب على المستوى الأول",
      };

      const safe = toStudentSafeQuestion(unsafeInput);

      expect(safe).toEqual({
        type: "essay",
        prompt: "ناقش أثر الذكاء الاصطناعي.",
        displayData: {
          maxLength: 1000,
          guidelines: "التزم بالحياد العلمي",
        },
      });
      expect(Object.keys(safe).sort()).toEqual([
        "displayData",
        "prompt",
        "type",
      ]);
      expect("answerKey" in safe).toBe(false);
      expect("gradingConfig" in safe).toBe(false);
      expect("sampleAnswer" in safe).toBe(false);
      expect("explanation" in safe).toBe(false);
      expect("id" in safe).toBe(false);
      // Original object remains untouched
      expect(unsafeInput.answerKey.sampleAnswer).toBe("إجابة نموذجية سرية");
    });
  });
});
