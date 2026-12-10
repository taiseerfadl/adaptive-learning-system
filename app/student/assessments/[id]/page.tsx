import { AssessmentRunner } from "@/components/student/assessment-runner";
import { Breadcrumbs, PageHeader } from "@/components/layout";

export default async function StudentAssessmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const assessmentId = parseInt(id, 10);

  return (
    <div className="space-y-6 font-sans">
      <Breadcrumbs
        items={[
          { label: "الطالب", href: "/student" },
          { label: "التقييمات", href: "/student/assessments" },
          { label: "تنفيذ الاختبار" },
        ]}
      />
      <PageHeader
        title="الاختبار التقييمي"
        description="أجب عن الأسئلة ليتم حساب نتيجتك وتحديث مستوى إتقان المهارات عبر خوارزمية BKT."
      />
      <AssessmentRunner assessmentId={assessmentId} />
    </div>
  );
}
