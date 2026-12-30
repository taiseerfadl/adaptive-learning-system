import { RoutePlaceholder } from "@/app/_components/workspace-page";
import { InstitutionSectionNav } from "@/components/institution";

export default function Page() {
  return (
    <div className="space-y-6 font-sans">
      <InstitutionSectionNav section="departments" />
      <RoutePlaceholder
        label={"تعديل القسم"}
        description={
          "هذه الصفحة مخصصة لـتعديل القسم، ويحتاج تنفيذها إلى ربط تفاصيل السجل وصلاحياته بمصدر البيانات الحالي."
        }
        backHref={"/institution/departments"}
        backLabel="العودة إلى الأقسام"
      />
    </div>
  );
}
