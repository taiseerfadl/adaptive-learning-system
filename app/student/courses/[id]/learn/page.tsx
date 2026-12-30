import { CourseLearningWorkspace } from "@/components/student/course-learning-workspace";
import { Breadcrumbs, PageHeader } from "@/components/layout";

export default async function StudentCourseLearnPage({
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
          { label: "التعلّم داخل الدورة" },
        ]}
      />
      <PageHeader
        title="التعلّم التفاعلي داخل الدورة"
        description="أكمل الدروس والأنشطة ليقوم محرك BKT وGemini بتحليل مستواك وتقديم المحتوى الأنسب لك."
      />
      <CourseLearningWorkspace courseId={courseId} />
    </div>
  );
}
