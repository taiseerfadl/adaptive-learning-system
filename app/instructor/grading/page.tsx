import { prisma } from "@/lib/db/prisma";
import { getSessionInstructorId } from "@/lib/student-auth";
import { EssayGradingStatus } from "@/generated/prisma/client";
import { Breadcrumbs, PageHeader } from "@/components/layout";
import { Card, CardContent } from "@/components/ui";
import {
  EssayGradingList,
  type PendingEssayItem,
} from "@/components/instructor/essay-grading-list";

export const dynamic = "force-dynamic";

export default async function InstructorGradingPage() {
  const instructorId = await getSessionInstructorId();

  if (!instructorId) {
    return (
      <div className="space-y-6 font-sans">
        <Breadcrumbs
          items={[
            { label: "المدرب", href: "/instructor" },
            { label: "تصحيح المقالات" },
          ]}
        />
        <PageHeader
          title="تصحيح الإجابات المقالية"
          description="مراجعة وتقييم إجابات الطلاب المقالية واعتماد درجاتهم."
        />
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            يرجى تسجيل الدخول بحساب مدرب للوصول إلى صفحة التصحيح.
          </CardContent>
        </Card>
      </div>
    );
  }

  const instructor = await prisma.instructor.findUnique({
    where: { userId: instructorId },
    select: { userId: true, institutionId: true },
  });

  const rows = instructor
    ? await prisma.essayGrading.findMany({
        where: {
          status: {
            in: [
              EssayGradingStatus.PENDING_AI,
              EssayGradingStatus.NEEDS_REVIEW,
              EssayGradingStatus.AI_FAILED,
              EssayGradingStatus.AI_GRADED,
            ],
          },
          studentAnswer: {
            attempt: {
              assessment: {
                course: instructor.institutionId
                  ? { institutionId: instructor.institutionId }
                  : { instructorId: instructor.userId },
              },
            },
          },
        },
        orderBy: { created_at: "desc" },
        select: {
          id: true,
          status: true,
          ai_score: true,
          ai_max_score: true,
          ai_feedback: true,
          ai_confidence: true,
          created_at: true,
          studentAnswer: {
            select: {
              submitted_answer: true,
              attempt: {
                select: {
                  student: {
                    select: {
                      user: { select: { name: true, email: true } },
                    },
                  },
                  assessment: {
                    select: {
                      title: true,
                      course: { select: { title: true } },
                    },
                  },
                },
              },
              attemptQuestion: {
                select: {
                  questionVersion: { select: { prompt: true } },
                },
              },
            },
          },
        },
      })
    : [];

  const items: PendingEssayItem[] = rows.map((row) => {
    const submitted = (row.studentAnswer.submitted_answer ?? {}) as {
      text?: unknown;
    };
    return {
      id: row.id,
      status: row.status,
      maxScore: Number(row.ai_max_score),
      aiScore: row.ai_score !== null ? Number(row.ai_score) : null,
      aiConfidence:
        row.ai_confidence !== null ? Number(row.ai_confidence) : null,
      aiFeedback: row.ai_feedback,
      createdAt: row.created_at.toISOString(),
      studentName:
        row.studentAnswer.attempt.student.user.name || "طالب",
      studentEmail: row.studentAnswer.attempt.student.user.email,
      courseTitle: row.studentAnswer.attempt.assessment.course.title,
      assessmentTitle: row.studentAnswer.attempt.assessment.title,
      questionPrompt:
        row.studentAnswer.attemptQuestion.questionVersion.prompt,
      answerText: typeof submitted.text === "string" ? submitted.text : "",
    };
  });

  return (
    <div className="space-y-6 font-sans">
      <Breadcrumbs
        items={[
          { label: "المدرب", href: "/instructor" },
          { label: "تصحيح المقالات" },
        ]}
      />
      <PageHeader
        title="تصحيح الإجابات المقالية"
        description="استعرض الإجابات المقالية المعلّقة، راجع تقييم الذكاء الاصطناعي، واعتمد الدرجة والملاحظات."
      />
      <EssayGradingList initialItems={items} />
    </div>
  );
}
