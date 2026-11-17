import { StudentsManager } from "@/components/institution/students-manager";
import { Breadcrumbs, PageHeader } from "@/components/layout";

export default function InstitutionStudentsPage() {
  return (
    <div className="space-y-6 font-sans">
      <Breadcrumbs
        items={[
          { label: "المؤسسة", href: "/institution" },
          { label: "إدارة الطلاب والحضور" },
        ]}
      />
      <PageHeader
        title="إدارة الطلاب ومتابعة الحضور والتقدم"
        description="تسجيل الطلاب، ربطهم بالدورات والمجموعات، رصد الحضور والغياب اليومي، ومتابعة الدرجات ومعدلات الإنجاز."
      />
      <StudentsManager />
    </div>
  );
}
