import { prisma } from "@/lib/db/prisma";
import { Prisma } from "@/generated/prisma/client";
import {
    ForbiddenError,
    NotFoundError,
    QuestionBankError,
} from "@/lib/question-bank/errors";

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
            course: { select: { institution_id: true, instructor_id: true } },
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
            course_id: assessment.course_id,
            student_id: studentUserId,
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
        assessment.course.institution_id ?? assessment.course.instructor_id;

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
                            : { concept: { course_id: assessment.course_id } },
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