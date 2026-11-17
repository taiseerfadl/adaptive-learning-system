import { InstitutionSettingsView } from "@/components/institution/institution-settings-view";
import { Breadcrumbs, PageHeader } from "@/components/layout";

export default function InstitutionSettingsPage() {
  return (
    <div className="space-y-6 font-sans">
      <Breadcrumbs
        items={[
          { label: "المؤسسة", href: "/institution" },
          { label: "إعدادات ومعلومات المؤسسة" },
        ]}
      />
      <PageHeader
        title="إعدادات وملف المؤسسة"
        description="تحديث الملف التعريفي للمؤسسة، التراخيص والسجل التجاري، وسائل الاتصال، والموقع الجغرافي."
      />
      <InstitutionSettingsView />
    </div>
  );
}
