import { StudentCourseCatalog } from "@/components/courses/student-course-catalog";
import { Breadcrumbs, PageHeader } from "@/components/layout";

export default function StudentCoursesPage() {
  return (
    <div className="space-y-6 font-sans">
      <Breadcrumbs
        items={[
          { label: "الطالب", href: "/student" },
          { label: "دليل الدورات والتسجيل" },
        ]}
      />
      <PageHeader
        title="الدورات التدريبية المتاحة"
        description="استعرض برامج ودبلومات المؤسسة المتاحة، اختر الشعبة المناسبة لك، وقدم طلب التسجيل لتأكيد انضمامك."
      />
      <StudentCourseCatalog />
    </div>
  );
}
