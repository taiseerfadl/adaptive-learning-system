import { CourseLearningWorkspace } from "@/components/student/course-learning-workspace";
import { Breadcrumbs, PageHeader } from "@/components/layout";

export default async function StudentCourseDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const courseId = parseInt(id, 10);

  return (
    <div className="space-y-6 font-sans">
      <Breadcrumbs
        items={[
          { label: "الطالب", href: "/student" },
          { label: "الدورات", href: "/student/courses" },
          { label: "مسار الدورة" },
        ]}
      />
      <PageHeader
        title="منهج الدورة والتعلّم التكيفي"
        description="استعرض الوحدات والدروس، نفّذ الأنشطة والاختبارات، واحصل على توجيه تكيفي مستمر بعد كل درس."
      />
      <CourseLearningWorkspace courseId={courseId} />
    </div>
  );
}
