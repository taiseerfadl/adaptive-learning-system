import { AnnouncementList as Component } from "@/components/admin/announcement-list";
import { InstitutionSectionNav } from "@/components/institution";

export default function Page() {
  return (
    <div className="space-y-6 font-sans">
      <InstitutionSectionNav section="chat" />
      <Component
        loading={false}
        title="إعلانات المؤسسة"
        description="واجهة إعلانات المؤسسة ضمن مساحة المؤسسة. المكوّن الحالي محفوظ؛ استكمال عرض السجلات والإجراءات يتطلب توصيل بيانات هذه الصفحة بالمصدر المعتمد."
      />
    </div>
  );
}
