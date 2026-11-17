import { HrManager } from "@/components/institution/hr-manager";
import { Breadcrumbs, PageHeader } from "@/components/layout";

export default function InstitutionHrPage() {
  return (
    <div className="space-y-6 font-sans">
      <Breadcrumbs
        items={[
          { label: "المؤسسة", href: "/institution" },
          { label: "الموارد البشرية والرواتب" },
        ]}
      />
      <PageHeader
        title="إدارة الموارد البشرية والكوادر (HR)"
        description="إدارة الموظفين، العقود والمسميات الوظيفية، طلبات الإجازات ومتابعتها، ومسيرات الرواتب والمستحقات المالية."
      />
      <HrManager />
    </div>
  );
}
