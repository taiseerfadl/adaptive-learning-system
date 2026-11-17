import { InstitutionErpDashboard } from "@/components/institution/erp-dashboard";
import { Breadcrumbs, PageHeader } from "@/components/layout";

export default function InstitutionDashboardPage() {
  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "المؤسسة", href: "/institution" },
          { label: "لوحة التحكم الرئيسية" },
        ]}
      />
      <PageHeader
        title="نظام إدارة المؤسسة التعليمية (ERP)"
        description="إدارة مركزية متكاملة لجميع العمليات الأكاديمية والمالية والإدارية والتواصل مع الطلاب."
      />
      <InstitutionErpDashboard />
    </div>
  );
}
