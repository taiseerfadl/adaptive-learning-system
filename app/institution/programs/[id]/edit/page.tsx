import { RoutePlaceholder } from "@/app/_components/workspace-page";
import { InstitutionSectionNav } from "@/components/institution";

export default function Page() {
  return (
    <div className="space-y-6 font-sans">
      <InstitutionSectionNav section="departments" />
      <RoutePlaceholder
        label={"تعديل البرنامج الأكاديمي"}
        description={
          "هذه الصفحة مخصصة لـتعديل البرنامج الأكاديمي، ويحتاج تنفيذها إلى ربط تفاصيل السجل وصلاحياته بمصدر البيانات الحالي."
        }
        backHref={"/institution/programs"}
        backLabel="العودة إلى البرامج الأكاديمية"
      />
    </div>
  );
}
