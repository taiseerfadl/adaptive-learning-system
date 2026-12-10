import { CourseApprovalList as Component, InstitutionSectionNav } from "@/components/institution";

export default function Page() {
  return (
    <div className="space-y-6 font-sans">
      <InstitutionSectionNav section="courses" />
      <Component
        loading={false}
        title="تفاصيل الدورة"
        description="واجهة تفاصيل الدورة ضمن مساحة المؤسسة. المكوّن الحالي محفوظ؛ استكمال عرض السجلات والإجراءات يتطلب توصيل بيانات هذه الصفحة بالمصدر المعتمد."
      />
    </div>
  );
}
