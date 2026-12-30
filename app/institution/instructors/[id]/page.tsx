import { InstructorCard as Component, InstitutionSectionNav } from "@/components/institution";

export default function Page() {
  return (
    <div className="space-y-6 font-sans">
      <InstitutionSectionNav section="instructors" />
      <Component
        loading={false}
        title="ملف المدرب"
        description="واجهة ملف المدرب ضمن مساحة المؤسسة. المكوّن الحالي محفوظ؛ استكمال عرض السجلات والإجراءات يتطلب توصيل بيانات هذه الصفحة بالمصدر المعتمد."
      />
    </div>
  );
}
