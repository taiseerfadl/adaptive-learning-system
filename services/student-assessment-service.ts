import { prisma } from "@/lib/db/prisma";
import { updateStudentConceptMasteries } from "@/services/adaptive-service";
import { applyAssessmentOutcome } from "@/services/assessment-outcome-service";
import { GradingStatus, Prisma } from "@/generated/prisma/client";
import {
    ForbiddenError,
    NotFoundError,
    QuestionBankError,
    ValidationError,
} from "@/lib/question-bank/errors";
import { z } from "zod";

export const ATTEMPT_STATUS = {
    IN_PROGRESS: "in_progress",
    EXPIRED: "expired",
    SUBMITTED: "submitted",
    GRADED: "graded",
} as const;

export type AttemptStatus = (typeof ATTEMPT_STATUS)[keyof typeof ATTEMPT_STATUS];

const SUBMIT_GRACE_MS = 60_000;

const ASSESSMENT_UNAVAILABLE = "الاختبار غير متاح";
const QUESTIONS_UNAVAILABLE =
    "تعذّر تجهيز أسئلة الاختبار حاليًا، تواصل مع المدرب";

export interface AttemptQuestionView {
    attemptQuestionId: number;
    questionId: number;
    orderIndex: number;
    type: string;
    prompt: string;
    displayData: unknown;
    points: number;
}

export interface StartAttemptResult {
    attemptId: number;
    attemptNumber: number;
    resumed: boolean;
    startedAt: string;
    expiresAt: string | null;
    timeLimitMinutes: number | null;
    maxScore: number;
    questions: AttemptQuestionView[];
}

interface PickedQuestion {
    questionId: number;
    versionId: number;
    type: string;
    points: number;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function shuffled<T>(items: readonly T[]): T[] {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j]!, result[i]!];
    }
    return result;
}

function computeExpiry(
    startedAt: Date,
    limitMinutes: number | null,
): Date | null {
    return limitMinutes && limitMinutes > 0
        ? new Date(startedAt.getTime() + limitMinutes * 60_000)
        : null;
}

function formatWait(ms: number): string {
    const minutes = Math.max(1, Math.ceil(ms / 60_000));
    if (minutes < 60) return `${minutes} دقيقة`;
    return `${Math.ceil(minutes / 60)} ساعة`;
}

/**
 * يوزّع الأسئلة على خانات القواعد العشوائية دون تكرار.
 * مطابقة ثنائية (Kuhn) حتى لا تفشل القواعد المتداخلة بسبب اختيار جشع.
 */
function assignRandomQuestions(
    slots: ReadonlyArray<readonly number[]>,
): number[] | null {
    const owner = new Map<number, number>(); // questionId -> slot
    const tryAssign = (slot: number, visited: Set<number>): boolean => {
        for (const questionId of slots[slot]!) {
            if (visited.has(questionId)) continue;
            visited.add(questionId);
            const current = owner.get(questionId);
            if (current === undefined || tryAssign(current, visited)) {
                owner.set(questionId, slot);
                return true;
            }
        }
        return false;
    };

    for (let slot = 0; slot < slots.length; slot++) {
        if (!tryAssign(slot, new Set<number>())) return null;
    }

    const result = new Array<number>(slots.length);
    for (const [questionId, slot] of owner) result[slot] = questionId;
    return result;
}

// القائمة القابلة للخلط في displayData لكل نوع سؤال
const SHUFFLE_KEY: Record<string, string> = {
    multiple_choice: "options",
    matching: "rightItems",
    ordering: "items",
};
// المطابقة والترتيب تُخلط دائمًا حتى لا يكشف ترتيب العرض الإجابة
const ALWAYS_SHUFFLE = new Set(["matching", "ordering"]);

function readItemIds(displayData: unknown, key: string): unknown[] | null {
    if (!displayData || typeof displayData !== "object") return null;
    const list = (displayData as Record<string, unknown>)[key];
    if (!Array.isArray(list)) return null;
    const ids = list.map((item) =>
        item && typeof item === "object"
            ? (item as { id?: unknown }).id
            : undefined,
    );
    if (ids.some((id) => id === undefined || id === null)) return null;
    return ids;
}

function planShuffledIds(
    type: string,
    displayData: unknown,
    shuffleOptions: boolean,
): unknown[] | null {
    const key = SHUFFLE_KEY[type];
    if (!key) return null;
    const mustShuffle = ALWAYS_SHUFFLE.has(type);
    if (!mustShuffle && !shuffleOptions) return null;

    const ids = readItemIds(displayData, key);
    if (!ids || ids.length < 2) return null;

    let candidate = shuffled(ids);
    if (mustShuffle) {
        for (
            let i = 0;
            i < 5 && candidate.every((id, idx) => id === ids[idx]);
            i++
        ) {
            candidate = shuffled(ids);
        }
    }
    return candidate;
}

function applyShuffledOrder(
    displayData: unknown,
    key: string,
    orderedIds: unknown[],
): unknown {
    if (!displayData || typeof displayData !== "object") return displayData;
    const record = displayData as Record<string, unknown>;
    const list = record[key];
    if (!Array.isArray(list)) return displayData;

    const byId = new Map<unknown, unknown>(
        list.map((item) => [(item as { id: unknown }).id, item]),
    );
    const reordered = orderedIds
        .map((id) => byId.get(id))
        .filter((item) => item !== undefined);
    if (reordered.length !== list.length) return displayData;
    return { ...record, [key]: reordered };
}

// ---------------------------------------------------------------------------
// عرض المحاولة للطالب (بدون مفاتيح الإجابة أو الشرح)
// ---------------------------------------------------------------------------

async function buildAttemptView(
    attemptId: number,
    resumed: boolean,
): Promise<StartAttemptResult> {
    const attempt = await prisma.assessmentAttempt.findUnique({
        where: { id: attemptId },
        include: {
            assessment: { select: { time_limit_minutes: true } },
            attemptQuestions: {
                orderBy: { order_index: "asc" },
                include: {
                    question: { select: { type: true } },
                    questionVersion: { select: { prompt: true, display_data: true } },
                },
            },
        },
    });
    if (!attempt) throw new NotFoundError();

    const questions: AttemptQuestionView[] = attempt.attemptQuestions.map(
        (aq) => {
            const type = String(aq.question.type).toLowerCase();
            const key = SHUFFLE_KEY[type];
            const order = aq.shuffled_option_ids;
            const displayData =
                key && Array.isArray(order)
                    ? applyShuffledOrder(aq.questionVersion.display_data, key, order)
                    : aq.questionVersion.display_data;
            return {
                attemptQuestionId: aq.id,
                questionId: aq.question_id,
                orderIndex: aq.order_index,
                type,
                prompt: aq.questionVersion.prompt,
                displayData,
                points: Number(aq.points),
            };
        },
    );

    const expiresAt = computeExpiry(
        attempt.started_at,
        attempt.assessment.time_limit_minutes,
    );

    return {
        attemptId: attempt.id,
        attemptNumber: attempt.attempt_number,
        resumed,
        startedAt: attempt.started_at.toISOString(),
        expiresAt: expiresAt ? expiresAt.toISOString() : null,
        timeLimitMinutes: attempt.assessment.time_limit_minutes,
        maxScore: Number(attempt.max_score),
        questions,
    };
}

// ---------------------------------------------------------------------------
// بدء محاولة
// ---------------------------------------------------------------------------

export async function startAttempt(
    params: { studentUserId: number; assessmentId: number },
    isRetry = false,
): Promise<StartAttemptResult> {
    const { studentUserId, assessmentId } = params;
    const now = new Date();

    // 1) الاختبار موجود ومنشور وغير محذوف
    const assessment = await prisma.assessment.findFirst({
        where: { id: assessmentId, is_published: true, deleted_at: null },
        include: {
            course: { select: { institutionId: true, instructorId: true } },
            assessmentQuestions: { orderBy: { order_index: "asc" } },
            randomRules: { orderBy: { id: "asc" } },
        },
    });
    if (!assessment) throw new NotFoundError(ASSESSMENT_UNAVAILABLE);

    // 2) الطالب مسجّل في الدورة
    const student = await prisma.student.findUnique({
        where: { userId: studentUserId },
        select: { userId: true },
    });
    if (!student) throw new ForbiddenError("حساب الطالب غير مكتمل");

    const enrollment = await prisma.courseEnrollment.findFirst({
        where: {
            courseId: assessment.course_id,
            studentId: studentUserId,
            status: "active",
        },
        select: { id: true },
    });
    if (!enrollment) {
        throw new ForbiddenError("يجب أن تكون مسجلًا في الدورة لبدء هذا الاختبار");
    }

    // 3) المحاولات السابقة
    const previous = await prisma.assessmentAttempt.findMany({
        where: { assessment_id: assessmentId, student_id: studentUserId },
        orderBy: { attempt_number: "asc" },
        select: {
            id: true,
            attempt_number: true,
            status: true,
            started_at: true,
            submitted_at: true,
        },
    });

    // 3.أ) محاولة جارية: استئناف، أو إغلاقها إن انتهت مهلتها
    const active = previous.find((a) => a.status === "in_progress");
    if (active) {
        const expiresAt = computeExpiry(
            active.started_at,
            assessment.time_limit_minutes,
        );
        if (!expiresAt || expiresAt > now) {
            return buildAttemptView(active.id, true);
        }
        await prisma.assessmentAttempt.updateMany({
            where: { id: active.id, status: "in_progress" },
            data: { status: "expired", submitted_at: expiresAt },
        });
        active.status = "expired";
        active.submitted_at = expiresAt;
    }

    // 4) عدد المحاولات (max_attempts = إجمالي المحاولات شاملًا الأولى)
    const limit = assessment.allow_retake ? assessment.max_attempts : 1;
    if (limit !== null && previous.length >= limit) {
        throw new QuestionBankError(
            "CONFLICT",
            assessment.allow_retake
                ? "استنفدت جميع محاولاتك في هذا الاختبار"
                : "هذا الاختبار لا يسمح بإعادة المحاولة وقد استخدمت محاولتك",
        );
    }

    // 5) الانتظار بين المحاولات (من وقت تسليم المحاولة السابقة)
    if (
        assessment.allow_retake &&
        assessment.retake_wait_hours &&
        assessment.retake_wait_hours > 0 &&
        previous.length > 0
    ) {
        const last = previous[previous.length - 1]!;
        const lastEnd = last.submitted_at ?? last.started_at;
        const availableAt = new Date(
            lastEnd.getTime() + assessment.retake_wait_hours * 3_600_000,
        );
        if (availableAt > now) {
            throw new QuestionBankError(
                "CONFLICT",
                `يمكنك إعادة الاختبار بعد ${formatWait(availableAt.getTime() - now.getTime())} تقريبًا`,
                { reason: "RETAKE_WAIT", availableAt: availableAt.toISOString() },
            );
        }
    }

    // 6) اختيار الأسئلة: الثابتة ثم العشوائية
    const picked: PickedQuestion[] = [];

    const fixedIds = assessment.assessmentQuestions.map((q) => q.question_id);
    const fixedRows =
        fixedIds.length > 0
            ? await prisma.question.findMany({
                where: { id: { in: fixedIds } },
                select: { id: true, type: true, current_version_id: true },
            })
            : [];
    const fixedInfo = new Map(fixedRows.map((q) => [q.id, q]));

    for (const fq of assessment.assessmentQuestions) {
        const info = fixedInfo.get(fq.question_id);
        if (!info || info.current_version_id === null) {
            throw new QuestionBankError("CONFLICT", QUESTIONS_UNAVAILABLE);
        }
        picked.push({
            questionId: info.id,
            versionId: info.current_version_id,
            type: String(info.type).toLowerCase(),
            points: Number(fq.points),
        });
    }

    const questionInfo = new Map<number, { type: string; versionId: number }>();
    const slotCandidates: number[][] = [];
    const slotPoints: number[] = [];

    const effectiveOwnerId =
        assessment.course.institutionId ?? assessment.course.instructorId;

    for (const rule of assessment.randomRules) {
        const rows = await prisma.question.findMany({
            where: {
                ...(effectiveOwnerId !== null
                    ? { owner_user_id: effectiveOwnerId }
                    : {}),
                deleted_at: null,
                is_active: true,
                current_version_id: { not: null },
                ...(fixedIds.length > 0 ? { id: { notIn: fixedIds } } : {}),
                ...(rule.difficulty ? { difficulty: rule.difficulty } : {}),
                ...(rule.question_type ? { type: rule.question_type } : {}),
                questionConcepts: {
                    some:
                        rule.concept_id !== null
                            ? { concept_id: rule.concept_id }
                            : { concept: { courseId: assessment.course_id } },
                },
            },
            select: { id: true, type: true, current_version_id: true },
        });

        for (const row of rows) {
            if (row.current_version_id !== null) {
                questionInfo.set(row.id, {
                    type: String(row.type).toLowerCase(),
                    versionId: row.current_version_id,
                });
            }
        }

        const ids = rows.map((r) => r.id);
        for (let i = 0; i < rule.question_count; i++) {
            slotCandidates.push(shuffled(ids));
            slotPoints.push(Number(rule.points_per_question));
        }
    }

    if (slotCandidates.length > 0) {
        const assignment = assignRandomQuestions(slotCandidates);
        if (!assignment) {
            throw new QuestionBankError("CONFLICT", QUESTIONS_UNAVAILABLE);
        }
        assignment.forEach((questionId, slot) => {
            const info = questionInfo.get(questionId)!;
            picked.push({
                questionId,
                versionId: info.versionId,
                type: info.type,
                points: slotPoints[slot]!,
            });
        });
    }

    if (picked.length === 0) {
        throw new QuestionBankError("CONFLICT", QUESTIONS_UNAVAILABLE);
    }

    const ordered = assessment.shuffle_questions ? shuffled(picked) : picked;

    const versions = await prisma.questionVersion.findMany({
        where: { id: { in: ordered.map((p) => p.versionId) } },
        select: { id: true, display_data: true },
    });
    const displayByVersion = new Map(versions.map((v) => [v.id, v.display_data]));

    const rows = ordered.map((p, index) => {
        const shuffledIds = planShuffledIds(
            p.type,
            displayByVersion.get(p.versionId),
            assessment.shuffle_options,
        );
        return {
            question_id: p.questionId,
            question_version_id: p.versionId,
            order_index: index + 1,
            points: p.points,
            ...(shuffledIds
                ? { shuffled_option_ids: shuffledIds as Prisma.InputJsonValue }
                : {}),
        };
    });

    const maxScore =
        Math.round(ordered.reduce((sum, p) => sum + p.points, 0) * 100) / 100;
    const nextNumber =
        previous.length > 0
            ? Math.max(...previous.map((a) => a.attempt_number)) + 1
            : 1;

    // 7) الحفظ في معاملة واحدة
    try {
        const attemptId = await prisma.$transaction(async (tx) => {
            const attempt = await tx.assessmentAttempt.create({
                data: {
                    assessment_id: assessment.id,
                    student_id: studentUserId,
                    enrollment_id: enrollment.id,
                    attempt_number: nextNumber,
                    status: "in_progress",
                    max_score: maxScore,
                    started_at: now,
                },
                select: { id: true },
            });
            await tx.attemptQuestion.createMany({
                data: rows.map((row) => ({ ...row, attempt_id: attempt.id })),
            });
            return attempt.id;
        });
        return buildAttemptView(attemptId, false);
    } catch (error) {
        // طلبان متزامنان: الثاني يرجع للأول كاستئناف
        const code = (error as { code?: unknown } | null)?.code;
        if (!isRetry && code === "P2002") {
            return startAttempt(params, true);
        }
        throw error;
    }
}

// ---------------------------------------------------------------------------
// تسليم المحاولة والتصحيح التلقائي
// ---------------------------------------------------------------------------

export interface SubmitAnswerInput {
    attemptQuestionId: number;
    answer?: unknown;
    responseTimeSeconds?: number | undefined;
}

export interface SubmitQuestionOutcome {
    attemptQuestionId: number;
    questionId: number;
    gradingStatus: GradingStatus;
    isCorrect: boolean | null;
    pointsEarned: number;
    maxPoints: number;
    feedback?: string | null;
}

export interface ConceptOutcome {
    questionId: number;
    conceptId: number;
    isCorrect: boolean | null;
}

export interface SubmitAttemptResult {
    attemptId: number;
    status: AttemptStatus;
    score: number;
    maxScore: number;
    scorePercent: number;
    passed: boolean | null;
    hasPendingEssay: boolean;
    submittedAt: string;
    questions: SubmitQuestionOutcome[];
    conceptOutcomes: ConceptOutcome[];
}

const submitAnswerItemSchema = z.object({
    attemptQuestionId: z.number().int().positive(),
    answer: z.unknown(),
    responseTimeSeconds: z.number().int().min(0).max(86_400).optional(),
});

const submitAnswersSchema = z.array(submitAnswerItemSchema);

function round2(value: number): number {
    return Math.round(value * 100) / 100;
}

function normalizeBlankText(
    raw: string,
    config: {
        trimWhitespace?: boolean;
        collapseWhitespace?: boolean;
        normalizeArabic?: boolean;
        ignorePunctuation?: boolean;
    } | null,
    caseSensitive: boolean,
): string {
    let text = raw;
    if (config?.trimWhitespace ?? true) {
        text = text.trim();
    }
    if (config?.collapseWhitespace) {
        text = text.replace(/\s+/g, " ");
    }
    if (config?.ignorePunctuation) {
        text = text.replace(/[\p{P}\p{S}]/gu, "");
    }
    if (config?.normalizeArabic) {
        text = text
            .replace(/[\u064B-\u065F\u0670]/g, "")
            .replace(/[أإآ]/g, "ا")
            .replace(/ة/g, "ه")
            .replace(/ى/g, "ي");
    }
    if (!caseSensitive) {
        text = text.toLowerCase();
    }
    return text;
}

interface GradedAnswer {
    isCorrect: boolean | null;
    pointsEarned: number;
    gradingStatus: GradingStatus;
    submittedAnswerJson: Prisma.InputJsonValue;
    needsEssayGrading: boolean;
    rubricSnapshot?: Prisma.InputJsonValue;
}

function wrongAutoGraded(submittedAnswer: unknown): GradedAnswer {
    return {
        isCorrect: false,
        pointsEarned: 0,
        gradingStatus: GradingStatus.AUTO_GRADED,
        submittedAnswerJson: (submittedAnswer ?? {}) as Prisma.InputJsonValue,
        needsEssayGrading: false,
    };
}

function gradeQuestionAnswer(
    type: string,
    maxPoints: number,
    answerKey: unknown,
    gradingConfig: unknown,
    rawAnswer: unknown,
): GradedAnswer {
    if (rawAnswer === undefined || rawAnswer === null || typeof rawAnswer !== "object") {
        return wrongAutoGraded(rawAnswer);
    }
    const ans = rawAnswer as Record<string, unknown>;
    const key = (answerKey ?? {}) as Record<string, unknown>;

    switch (type) {
        case "multiple_choice": {
            if (typeof ans.selectedOptionId !== "string") {
                return wrongAutoGraded(rawAnswer);
            }
            const correct = ans.selectedOptionId === key.correctOptionId;
            return {
                isCorrect: correct,
                pointsEarned: correct ? round2(maxPoints) : 0,
                gradingStatus: GradingStatus.AUTO_GRADED,
                submittedAnswerJson: rawAnswer as Prisma.InputJsonValue,
                needsEssayGrading: false,
            };
        }

        case "true_false": {
            if (typeof ans.selected !== "boolean") {
                return wrongAutoGraded(rawAnswer);
            }
            const correct = ans.selected === key.correct;
            return {
                isCorrect: correct,
                pointsEarned: correct ? round2(maxPoints) : 0,
                gradingStatus: GradingStatus.AUTO_GRADED,
                submittedAnswerJson: rawAnswer as Prisma.InputJsonValue,
                needsEssayGrading: false,
            };
        }

        case "fill_blank": {
            if (!Array.isArray(ans.blanks) || !Array.isArray(key.blanks)) {
                return wrongAutoGraded(rawAnswer);
            }
            const keyBlanks = key.blanks as Array<{
                index: number;
                accepted: string[];
                caseSensitive: boolean;
            }>;
            if (keyBlanks.length === 0) {
                return wrongAutoGraded(rawAnswer);
            }
            const submittedByIndex = new Map<number, string>();
            for (const item of ans.blanks) {
                if (
                    item &&
                    typeof item === "object" &&
                    typeof (item as { index?: unknown }).index === "number" &&
                    typeof (item as { value?: unknown }).value === "string"
                ) {
                    submittedByIndex.set(
                        (item as { index: number }).index,
                        (item as { value: string }).value,
                    );
                }
            }
            const cfg =
                gradingConfig && typeof gradingConfig === "object"
                    ? (gradingConfig as {
                        trimWhitespace?: boolean;
                        collapseWhitespace?: boolean;
                        normalizeArabic?: boolean;
                        ignorePunctuation?: boolean;
                    })
                    : null;

            let matched = 0;
            for (const kb of keyBlanks) {
                const subVal = submittedByIndex.get(kb.index);
                if (subVal === undefined) continue;
                const normSub = normalizeBlankText(subVal, cfg, kb.caseSensitive);
                const isHit = kb.accepted.some(
                    (acc) => normalizeBlankText(acc, cfg, kb.caseSensitive) === normSub,
                );
                if (isHit) matched++;
            }
            const allCorrect = matched === keyBlanks.length;
            const pointsEarned = round2(maxPoints * (matched / keyBlanks.length));
            return {
                isCorrect: allCorrect,
                pointsEarned,
                gradingStatus: GradingStatus.AUTO_GRADED,
                submittedAnswerJson: rawAnswer as Prisma.InputJsonValue,
                needsEssayGrading: false,
            };
        }

        case "matching": {
            if (
                !ans.pairs ||
                typeof ans.pairs !== "object" ||
                Array.isArray(ans.pairs) ||
                !key.pairs ||
                typeof key.pairs !== "object"
            ) {
                return wrongAutoGraded(rawAnswer);
            }
            const keyPairs = key.pairs as Record<string, string>;
            const subPairs = ans.pairs as Record<string, unknown>;
            const entries = Object.entries(keyPairs);
            if (entries.length === 0) {
                return wrongAutoGraded(rawAnswer);
            }
            let matched = 0;
            for (const [leftId, rightId] of entries) {
                if (subPairs[leftId] === rightId) {
                    matched++;
                }
            }
            const allCorrect = matched === entries.length;
            const pointsEarned = round2(maxPoints * (matched / entries.length));
            return {
                isCorrect: allCorrect,
                pointsEarned,
                gradingStatus: GradingStatus.AUTO_GRADED,
                submittedAnswerJson: rawAnswer as Prisma.InputJsonValue,
                needsEssayGrading: false,
            };
        }

        case "ordering": {
            if (!Array.isArray(ans.orderedIds) || !Array.isArray(key.correctOrder)) {
                return wrongAutoGraded(rawAnswer);
            }
            const correctOrder = key.correctOrder as string[];
            const orderedIds = ans.orderedIds as unknown[];
            if (
                correctOrder.length === 0 ||
                orderedIds.length !== correctOrder.length ||
                orderedIds.some((id) => typeof id !== "string")
            ) {
                return wrongAutoGraded(rawAnswer);
            }
            const uniqueIds = new Set(orderedIds as string[]);
            if (uniqueIds.size !== correctOrder.length) {
                return wrongAutoGraded(rawAnswer);
            }
            let matched = 0;
            for (let i = 0; i < correctOrder.length; i++) {
                if (orderedIds[i] === correctOrder[i]) {
                    matched++;
                }
            }
            const allCorrect = matched === correctOrder.length;
            const pointsEarned = round2(maxPoints * (matched / correctOrder.length));
            return {
                isCorrect: allCorrect,
                pointsEarned,
                gradingStatus: GradingStatus.AUTO_GRADED,
                submittedAnswerJson: rawAnswer as Prisma.InputJsonValue,
                needsEssayGrading: false,
            };
        }

        case "essay": {
            if (typeof ans.text !== "string") {
                return wrongAutoGraded(rawAnswer);
            }
            return {
                isCorrect: null,
                pointsEarned: 0,
                gradingStatus: GradingStatus.PENDING,
                submittedAnswerJson: rawAnswer as Prisma.InputJsonValue,
                needsEssayGrading: true,
                rubricSnapshot: (gradingConfig ?? {}) as Prisma.InputJsonValue,
            };
        }

        default:
            return wrongAutoGraded(rawAnswer);
    }
}

function collectPrimaryConceptOutcomes(
    questions: ReadonlyArray<{
        questionId: number;
        isCorrect: boolean | null;
        courseConcepts: ReadonlyArray<{ concept_id: number; is_primary: boolean }>;
    }>,
): ConceptOutcome[] {
    const outcomes: ConceptOutcome[] = [];
    for (const q of questions) {
        if (q.courseConcepts.length === 0) continue;
        const primary =
            q.courseConcepts.find((c) => c.is_primary) ?? q.courseConcepts[0]!;
        outcomes.push({
            questionId: q.questionId,
            conceptId: primary.concept_id,
            isCorrect: q.isCorrect,
        });
    }
    return outcomes;
}

export async function submitAttempt(params: {
    studentUserId: number;
    attemptId: number;
    answers: SubmitAnswerInput[];
}): Promise<SubmitAttemptResult> {
    const parsedAnswers = submitAnswersSchema.safeParse(params.answers);
    if (!parsedAnswers.success) {
        throw new ValidationError("صيغة الإجابات غير صالحة", parsedAnswers.error);
    }

    const { studentUserId, attemptId } = params;
    const submittedItems = parsedAnswers.data;
    const now = new Date();

    // التحقق من عدم تكرار attemptQuestionId في الطلب
    const byAttemptQuestionId = new Map<number, SubmitAnswerInput>();
    for (const item of submittedItems) {
        if (byAttemptQuestionId.has(item.attemptQuestionId)) {
            throw new ValidationError("لا يمكن إرسال أكثر من إجابة لنفس السؤال");
        }
        byAttemptQuestionId.set(item.attemptQuestionId, item);
    }

    const attempt = await prisma.assessmentAttempt.findUnique({
        where: { id: attemptId },
        include: {
            assessment: {
                select: {
                    course_id: true,
                    time_limit_minutes: true,
                    passing_score: true,
                },
            },
            attemptQuestions: {
                orderBy: { order_index: "asc" },
                include: {
                    question: {
                        select: {
                            type: true,
                            questionConcepts: {
                                select: {
                                    concept_id: true,
                                    is_primary: true,
                                    concept: { select: { courseId: true } },
                                },
                            },
                        },
                    },
                    questionVersion: {
                        select: {
                            answerKey: {
                                select: { answer_key: true, grading_config: true },
                            },
                        },
                    },
                },
            },
        },
    });

    if (!attempt) {
        throw new NotFoundError("المحاولة غير موجودة");
    }
    if (attempt.student_id !== studentUserId) {
        throw new ForbiddenError("لا تملك صلاحية تسليم هذه المحاولة");
    }
    if (attempt.status !== ATTEMPT_STATUS.IN_PROGRESS) {
        throw new QuestionBankError("CONFLICT", "تم تسليم هذه المحاولة أو إغلاقها مسبقًا");
    }

    const expiresAt = computeExpiry(
        attempt.started_at,
        attempt.assessment.time_limit_minutes,
    );
    if (expiresAt && now.getTime() > expiresAt.getTime() + SUBMIT_GRACE_MS) {
        await prisma.assessmentAttempt.updateMany({
            where: { id: attempt.id, status: ATTEMPT_STATUS.IN_PROGRESS },
            data: { status: ATTEMPT_STATUS.EXPIRED, submitted_at: expiresAt },
        });
        throw new QuestionBankError("CONFLICT", "انتهى وقت الاختبار");
    }

    const validAttemptQuestionIds = new Set(
        attempt.attemptQuestions.map((aq) => aq.id),
    );
    for (const submittedId of byAttemptQuestionId.keys()) {
        if (!validAttemptQuestionIds.has(submittedId)) {
            throw new ValidationError("يوجد سؤال لا ينتمي إلى هذه المحاولة");
        }
    }

    const gradedItems = attempt.attemptQuestions.map((aq) => {
        const sub = byAttemptQuestionId.get(aq.id);
        const maxPoints = Number(aq.points);
        const type = String(aq.question.type).toLowerCase();
        const graded = sub
            ? gradeQuestionAnswer(
                type,
                maxPoints,
                aq.questionVersion.answerKey?.answer_key,
                aq.questionVersion.answerKey?.grading_config,
                sub.answer,
            )
            : wrongAutoGraded({});

        const courseConcepts = aq.question.questionConcepts
            .filter((qc) => qc.concept.courseId === attempt.assessment.course_id)
            .map((qc) => ({
                concept_id: qc.concept_id,
                is_primary: qc.is_primary,
            }));

        return {
            attemptQuestionId: aq.id,
            questionId: aq.question_id,
            maxPoints,
            responseTimeSeconds: sub?.responseTimeSeconds ?? 0,
            graded,
            courseConcepts,
        };
    });

    const hasPendingEssay = gradedItems.some(
        (item) => item.graded.gradingStatus === GradingStatus.PENDING,
    );
    const finalStatus: AttemptStatus = hasPendingEssay
        ? ATTEMPT_STATUS.SUBMITTED
        : ATTEMPT_STATUS.GRADED;

    const score = round2(
        gradedItems.reduce((sum, item) => sum + item.graded.pointsEarned, 0),
    );
    const maxScore = Number(attempt.max_score);
    const scorePercent = maxScore > 0 ? round2((score / maxScore) * 100) : 0;
    const passed: boolean | null = hasPendingEssay
        ? null
        : scorePercent >= attempt.assessment.passing_score * 100;

    await prisma.$transaction(async (tx) => {
        const updated = await tx.assessmentAttempt.updateMany({
            where: { id: attempt.id, status: ATTEMPT_STATUS.IN_PROGRESS },
            data: {
                status: finalStatus,
                score,
                score_percent: scorePercent,
                passed: passed ?? false,
                submitted_at: now,
                completed_at: now,
                ...(hasPendingEssay ? {} : { graded_at: now }),
            },
        });
        if (updated.count === 0) {
            throw new QuestionBankError(
                "CONFLICT",
                "تم تسليم هذه المحاولة أو إغلاقها مسبقًا",
            );
        }

        for (const item of gradedItems) {
            const createdAnswer = await tx.studentAnswer.create({
                data: {
                    attempt_id: attempt.id,
                    attempt_question_id: item.attemptQuestionId,
                    question_id: item.questionId,
                    submitted_answer: item.graded.submittedAnswerJson,
                    is_correct: item.graded.isCorrect,
                    points_earned: item.graded.pointsEarned,
                    grading_status: item.graded.gradingStatus,
                    response_time_seconds: item.responseTimeSeconds,
                    answered_at: now,
                },
                select: { id: true },
            });

            if (item.graded.needsEssayGrading) {
                await tx.essayGrading.create({
                    data: {
                        student_answer_id: createdAnswer.id,
                        rubric_snapshot: item.graded.rubricSnapshot ?? {},
                        ai_max_score: item.maxPoints,
                    },
                });
            }
        }
    });

    const conceptOutcomes = collectPrimaryConceptOutcomes(
        gradedItems.map((item) => ({
            questionId: item.questionId,
            isCorrect: item.graded.isCorrect,
            courseConcepts: item.courseConcepts,
        })),
    );

    // Update BKT concept masteries for graded (non-essay-pending) answers,
    // using each question's primary concept in the assessment's course.
    const masteryObservations = conceptOutcomes.filter(
        (c) => c.isCorrect !== null,
    );
    if (masteryObservations.length > 0) {
        await updateStudentConceptMasteries(attempt.student_id, masteryObservations.map((c) => ({
            conceptId: c.conceptId,
            isCorrect: c.isCorrect === true,
        })));
    }

    if (!hasPendingEssay) {
        try {
            await applyAssessmentOutcome(attempt.id);
        } catch (error) {
            console.error("Failed to apply assessment outcome:", error);
        }
    }

    return {
        attemptId: attempt.id,
        status: finalStatus,
        score,
        maxScore,
        scorePercent,
        passed,
        hasPendingEssay,
        submittedAt: now.toISOString(),
        questions: gradedItems.map((item) => ({
            attemptQuestionId: item.attemptQuestionId,
            questionId: item.questionId,
            gradingStatus: item.graded.gradingStatus,
            isCorrect: item.graded.isCorrect,
            pointsEarned: item.graded.pointsEarned,
            maxPoints: item.maxPoints,
        })),
        conceptOutcomes,
    };
}

// ---------------------------------------------------------------------------
// قائمة وتفاصيل الاختبارات للطالب
// ---------------------------------------------------------------------------

export type StudentAssessmentState =
    | "available"
    | "in_progress"
    | "wait"
    | "no_attempts_left"
    | "completed";

export interface StudentAttemptSummary {
    id: number;
    status: string;
    scorePercent: number | null;
    submittedAt: string | null;
}

export interface StudentAssessmentSummary {
    id: number;
    title: string;
    courseId: number;
    courseTitle: string;
    timeLimitMinutes: number | null;
    allowRetake: boolean;
    maxAttempts: number | null;
    passingScore: number;
    attemptCount: number;
    lastAttempt: StudentAttemptSummary | null;
    state: StudentAssessmentState;
    availableAt: string | null;
}

export interface StudentAssessmentDetail extends StudentAssessmentSummary {
    questionCount: number;
}

interface AttemptStateInput {
    id: number;
    status: string;
    score_percent: Prisma.Decimal | null;
    passed: boolean;
    started_at: Date;
    submitted_at: Date | null;
}

function computeAssessmentState(
    assessment: {
        time_limit_minutes: number | null;
        allow_retake: boolean;
        max_attempts: number | null;
        retake_wait_hours: number | null;
    },
    attempts: ReadonlyArray<AttemptStateInput>,
    now: Date,
): {
    state: StudentAssessmentState;
    availableAt: string | null;
    lastAttempt: StudentAttemptSummary | null;
} {
    const last = attempts.length > 0 ? attempts[attempts.length - 1]! : null;
    let lastEffectiveStatus = last?.status ?? null;
    let lastEffectiveSubmittedAt = last?.submitted_at ?? null;

    const active = attempts.find((a) => a.status === ATTEMPT_STATUS.IN_PROGRESS);
    if (active) {
        const expiresAt = computeExpiry(
            active.started_at,
            assessment.time_limit_minutes,
        );
        if (!expiresAt || expiresAt > now) {
            return {
                state: "in_progress",
                availableAt: null,
                lastAttempt: last
                    ? {
                        id: last.id,
                        status: last.status,
                        scorePercent:
                            last.score_percent !== null
                                ? Number(last.score_percent)
                                : null,
                        submittedAt: last.submitted_at
                            ? last.submitted_at.toISOString()
                            : null,
                    }
                    : null,
            };
        }
        if (last && last.id === active.id) {
            lastEffectiveStatus = ATTEMPT_STATUS.EXPIRED;
            lastEffectiveSubmittedAt = expiresAt;
        }
    }

    const lastAttempt: StudentAttemptSummary | null = last
        ? {
            id: last.id,
            status: lastEffectiveStatus!,
            scorePercent:
                last.score_percent !== null ? Number(last.score_percent) : null,
            submittedAt: lastEffectiveSubmittedAt
                ? lastEffectiveSubmittedAt.toISOString()
                : null,
        }
        : null;

    if (attempts.some((a) => a.passed)) {
        return { state: "completed", availableAt: null, lastAttempt };
    }

    const limit = assessment.allow_retake ? assessment.max_attempts : 1;
    if (limit !== null && attempts.length >= limit) {
        return { state: "no_attempts_left", availableAt: null, lastAttempt };
    }

    if (
        assessment.allow_retake &&
        assessment.retake_wait_hours &&
        assessment.retake_wait_hours > 0 &&
        last
    ) {
        const lastEnd = lastEffectiveSubmittedAt ?? last.started_at;
        const availableDate = new Date(
            lastEnd.getTime() + assessment.retake_wait_hours * 3_600_000,
        );
        if (availableDate > now) {
            return {
                state: "wait",
                availableAt: availableDate.toISOString(),
                lastAttempt,
            };
        }
    }

    return { state: "available", availableAt: null, lastAttempt };
}

export async function listStudentAssessments(
    studentUserId: number,
): Promise<StudentAssessmentSummary[]> {
    const now = new Date();

    const student = await prisma.student.findUnique({
        where: { userId: studentUserId },
        select: { userId: true },
    });
    if (!student) throw new ForbiddenError("حساب الطالب غير مكتمل");

    const enrollments = await prisma.courseEnrollment.findMany({
        where: { studentId: studentUserId, status: "active" },
        select: { courseId: true },
    });
    const activeCourseIds = Array.from(
        new Set(enrollments.map((e) => e.courseId)),
    );
    if (activeCourseIds.length === 0) return [];

    const assessments = await prisma.assessment.findMany({
        where: {
            course_id: { in: activeCourseIds },
            is_published: true,
            deleted_at: null,
        },
        orderBy: { id: "asc" },
        select: {
            id: true,
            title: true,
            course_id: true,
            time_limit_minutes: true,
            allow_retake: true,
            max_attempts: true,
            retake_wait_hours: true,
            passing_score: true,
            course: { select: { title: true } },
        },
    });
    if (assessments.length === 0) return [];

    const attempts = await prisma.assessmentAttempt.findMany({
        where: {
            student_id: studentUserId,
            assessment_id: { in: assessments.map((a) => a.id) },
        },
        orderBy: { attempt_number: "asc" },
        select: {
            id: true,
            assessment_id: true,
            status: true,
            score_percent: true,
            passed: true,
            started_at: true,
            submitted_at: true,
        },
    });

    const attemptsByAssessment = new Map<number, AttemptStateInput[]>();
    for (const attempt of attempts) {
        const list = attemptsByAssessment.get(attempt.assessment_id) ?? [];
        list.push(attempt);
        attemptsByAssessment.set(attempt.assessment_id, list);
    }

    return assessments.map((a) => {
        const list = attemptsByAssessment.get(a.id) ?? [];
        const { state, availableAt, lastAttempt } = computeAssessmentState(
            a,
            list,
            now,
        );
        return {
            id: a.id,
            title: a.title,
            courseId: a.course_id,
            courseTitle: a.course.title,
            timeLimitMinutes: a.time_limit_minutes,
            allowRetake: a.allow_retake,
            maxAttempts: a.max_attempts,
            passingScore: a.passing_score,
            attemptCount: list.length,
            lastAttempt,
            state,
            availableAt,
        };
    });
}

export async function getStudentAssessment(
    studentUserId: number,
    assessmentId: number,
): Promise<StudentAssessmentDetail> {
    const now = new Date();

    const assessment = await prisma.assessment.findFirst({
        where: { id: assessmentId, is_published: true, deleted_at: null },
        select: {
            id: true,
            title: true,
            course_id: true,
            time_limit_minutes: true,
            allow_retake: true,
            max_attempts: true,
            retake_wait_hours: true,
            passing_score: true,
            course: { select: { title: true } },
            _count: { select: { assessmentQuestions: true } },
            randomRules: { select: { question_count: true } },
        },
    });
    if (!assessment) throw new NotFoundError(ASSESSMENT_UNAVAILABLE);

    const student = await prisma.student.findUnique({
        where: { userId: studentUserId },
        select: { userId: true },
    });
    if (!student) throw new ForbiddenError("حساب الطالب غير مكتمل");

    const enrollment = await prisma.courseEnrollment.findFirst({
        where: {
            courseId: assessment.course_id,
            studentId: studentUserId,
            status: "active",
        },
        select: { id: true },
    });
    if (!enrollment) {
        throw new ForbiddenError("يجب أن تكون مسجلًا في الدورة لعرض هذا الاختبار");
    }

    const attempts = await prisma.assessmentAttempt.findMany({
        where: { assessment_id: assessmentId, student_id: studentUserId },
        orderBy: { attempt_number: "asc" },
        select: {
            id: true,
            status: true,
            score_percent: true,
            passed: true,
            started_at: true,
            submitted_at: true,
        },
    });

    const { state, availableAt, lastAttempt } = computeAssessmentState(
        assessment,
        attempts,
        now,
    );
    const questionCount =
        assessment._count.assessmentQuestions +
        assessment.randomRules.reduce((sum, r) => sum + r.question_count, 0);

    return {
        id: assessment.id,
        title: assessment.title,
        courseId: assessment.course_id,
        courseTitle: assessment.course.title,
        timeLimitMinutes: assessment.time_limit_minutes,
        allowRetake: assessment.allow_retake,
        maxAttempts: assessment.max_attempts,
        passingScore: assessment.passing_score,
        attemptCount: attempts.length,
        lastAttempt,
        state,
        availableAt,
        questionCount,
    };
}

// ---------------------------------------------------------------------------
// نتيجة محاولة مسلّمة للطالب
// ---------------------------------------------------------------------------

export type AttemptResultView = Omit<SubmitAttemptResult, "conceptOutcomes">;

export async function getAttemptResult(
    studentUserId: number,
    attemptId: number,
): Promise<AttemptResultView> {
    const attempt = await prisma.assessmentAttempt.findUnique({
        where: { id: attemptId },
        select: {
            id: true,
            student_id: true,
            status: true,
            score: true,
            max_score: true,
            score_percent: true,
            passed: true,
            started_at: true,
            submitted_at: true,
            attemptQuestions: {
                orderBy: { order_index: "asc" },
                select: {
                    id: true,
                    question_id: true,
                    points: true,
                    studentAnswer: {
                        select: {
                            grading_status: true,
                            is_correct: true,
                            points_earned: true,
                            essayGrading: {
                                select: {
                                    ai_feedback: true,
                                    instructor_feedback: true,
                                },
                            },
                        },
                    },
                },
            },
        },
    });

    if (!attempt || attempt.student_id !== studentUserId) {
        throw new NotFoundError("المحاولة غير موجودة");
    }

    if (attempt.status === ATTEMPT_STATUS.IN_PROGRESS) {
        throw new QuestionBankError("CONFLICT", "لم يتم تسليم المحاولة بعد");
    }

    const questions: SubmitQuestionOutcome[] = attempt.attemptQuestions.map(
        (aq) => {
            const gradingStatus =
                aq.studentAnswer?.grading_status ?? GradingStatus.AUTO_GRADED;
            const essayGrading = aq.studentAnswer?.essayGrading;
            const feedback =
                gradingStatus === GradingStatus.INSTRUCTOR_REVIEWED
                    ? (essayGrading?.instructor_feedback ?? null)
                    : gradingStatus === GradingStatus.AI_GRADED
                      ? (essayGrading?.ai_feedback ?? null)
                      : null;

            return {
                attemptQuestionId: aq.id,
                questionId: aq.question_id,
                gradingStatus,
                isCorrect: aq.studentAnswer ? aq.studentAnswer.is_correct : false,
                pointsEarned: aq.studentAnswer
                    ? Number(aq.studentAnswer.points_earned)
                    : 0,
                maxPoints: Number(aq.points),
                feedback,
            };
        },
    );

    const hasPendingEssay = questions.some(
        (q) => q.gradingStatus === GradingStatus.PENDING,
    );

    return {
        attemptId: attempt.id,
        status: attempt.status as AttemptStatus,
        score: Number(attempt.score),
        maxScore: Number(attempt.max_score),
        scorePercent:
            attempt.score_percent !== null ? Number(attempt.score_percent) : 0,
        passed: hasPendingEssay ? null : attempt.passed,
        hasPendingEssay,
        submittedAt: (attempt.submitted_at ?? attempt.started_at).toISOString(),
        questions,
    };
}