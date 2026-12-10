import { ProgramCard as Component, InstitutionSectionNav } from "@/components/institution";

export default function Page() {
  return (
    <div className="space-y-6 font-sans">
      <InstitutionSectionNav section="departments" />
      <Component
        loading={false}
        title="تفاصيل البرنامج الأكاديمي"
        description="واجهة تفاصيل البرنامج الأكاديمي ضمن مساحة المؤسسة. المكوّن الحالي محفوظ؛ استكمال عرض السجلات والإجراءات يتطلب توصيل بيانات هذه الصفحة بالمصدر المعتمد."
      />
    </div>
  );
}
