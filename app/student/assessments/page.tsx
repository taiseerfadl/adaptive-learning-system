import { StudentAssessmentsList } from "@/components/student/assessments-list";
import { Breadcrumbs, PageHeader } from "@/components/layout";

export default function StudentAssessmentsPage() {
  return (
    <div className="space-y-6 font-sans">
      <Breadcrumbs
        items={[
          { label: "الطالب", href: "/student" },
          { label: "التقييمات" },
        ]}
      />
      <PageHeader
        title="التقييمات والاختبارات"
        description="استعرض الاختبارات المتاحة لدوراتك، تابع حالة محاولاتك، وابدأ أو استكمل تقييماتك."
      />
      <StudentAssessmentsList />
    </div>
  );
}
