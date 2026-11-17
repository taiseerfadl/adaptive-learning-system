import { FinanceManager } from "@/components/institution/finance-manager";
import { Breadcrumbs, PageHeader } from "@/components/layout";

export default function InstitutionFinancePage() {
  return (
    <div className="space-y-6 font-sans">
      <Breadcrumbs
        items={[
          { label: "المؤسسة", href: "/institution" },
          { label: "الإدارة المالية والفواتير" },
        ]}
      />
      <PageHeader
        title="الإدارة المالية والتدفقات النقدية"
        description="متابعة الإيرادات والمصروفات، إدارة رسوم الدورات والفواتير، تحصيل الدفعات، ومراقبة الالتزامات والديون."
      />
      <FinanceManager />
    </div>
  );
}
