import { CoursesManager } from "@/components/institution/courses-manager";
import { Breadcrumbs, PageHeader } from "@/components/layout";

export default function InstitutionCoursesPage() {
  return (
    <div className="space-y-6 font-sans">
      <Breadcrumbs
        items={[
          { label: "المؤسسة", href: "/institution" },
          { label: "إدارة الدورات والشُعب" },
        ]}
      />
      <PageHeader
        title="إدارة الدورات التدريبية والشُعب"
        description="إضافة وتعديل وحذف الدورات، تحديد الرسوم والمواعيد، وتوزيع المجموعات الدراسية والمدربين المشرفين."
      />
      <CoursesManager />
    </div>
  );
}
