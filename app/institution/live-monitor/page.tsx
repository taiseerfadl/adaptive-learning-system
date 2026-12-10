import { RoutePlaceholder } from "@/app/_components/workspace-page";
import { InstitutionSectionNav } from "@/components/institution";

export default function Page() {
  return (
    <div className="space-y-6 font-sans">
      <InstitutionSectionNav section="liveMonitor" />
      <RoutePlaceholder
        label={"مراقبة الجلسات المباشرة"}
        description={
          "هذه الصفحة مخصصة لـمراقبة الجلسات المباشرة، ويحتاج تنفيذها إلى ربط تفاصيل السجل وصلاحياته بمصدر البيانات الحالي."
        }
        backHref={"/institution"}
        backLabel="العودة إلى لوحة التحكم"
      />
    </div>
  );
}
