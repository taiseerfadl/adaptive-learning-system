import { InstructorCourseWorkspace } from "@/components/instructor/instructor-course-workspace";
import { Breadcrumbs, PageHeader } from "@/components/layout";

export default function InstructorMyCoursesPage() {
  return (
    <div className="space-y-6 font-sans">
      <Breadcrumbs
        items={[
          { label: "المدرب", href: "/instructor" },
          { label: "دوراتي" },
        ]}
      />
      <PageHeader
        title="إدارة الدورات والمتدربين"
        description="أنشئ الدورات، تابع تقدم الطلاب وإتقان المهارات (BKT)، وشغّل تحليل الأنماط (K-Means)."
      />
      <InstructorCourseWorkspace />
    </div>
  );
}
