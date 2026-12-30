import { ChatRoom as Component } from "@/components/chat/chat-room";
import { InstitutionSectionNav } from "@/components/institution";

export default function Page() {
  return (
    <div className="space-y-6 font-sans">
      <InstitutionSectionNav section="chat" />
      <Component
        loading={false}
        title="محادثات المؤسسة"
        description="واجهة محادثات المؤسسة ضمن مساحة المؤسسة. المكوّن الحالي محفوظ؛ استكمال عرض السجلات والإجراءات يتطلب توصيل بيانات هذه الصفحة بالمصدر المعتمد."
      />
    </div>
  );
}
