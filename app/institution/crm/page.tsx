import { CrmManager } from "@/components/institution/crm-manager";
import { Breadcrumbs, PageHeader } from "@/components/layout";

export default function InstitutionCrmPage() {
  return (
    <div className="space-y-6 font-sans">
      <Breadcrumbs
        items={[
          { label: "المؤسسة", href: "/institution" },
          { label: "علاقات العملاء والطلبات" },
        ]}
      />
      <PageHeader
        title="إدارة علاقات العملاء وطلبات التسجيل (CRM)"
        description="استقبال طلبات التسجيل الواردة من الطلاب، معالجة الاستفسارات، متابعة المهتمين، واعتماد التسجيل الفعلي دون تكرار للبيانات."
      />
      <CrmManager />
    </div>
  );
}
