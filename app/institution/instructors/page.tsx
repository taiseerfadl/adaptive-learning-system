import { TrainersManager } from "@/components/institution/trainers-manager";
import { Breadcrumbs, PageHeader } from "@/components/layout";

export default function InstitutionInstructorsPage() {
  return (
    <div className="space-y-6 font-sans">
      <Breadcrumbs
        items={[
          { label: "المؤسسة", href: "/institution" },
          { label: "إدارة المدربين والجداول" },
        ]}
      />
      <PageHeader
        title="إدارة الكادر التدريبي والجداول الأسبوعية"
        description="متابعة ملفات المدربين، تخصيص الشعب الدراسية، إدارة الجداول والقاعات الأسبوعية، وتقييم جودة التدريب."
      />
      <TrainersManager />
    </div>
  );
}
