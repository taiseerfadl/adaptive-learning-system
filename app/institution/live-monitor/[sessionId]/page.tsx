import { RoutePlaceholder } from "@/app/_components/workspace-page";
import { InstitutionSectionNav } from "@/components/institution";

export default function Page() {
  return (
    <div className="space-y-6 font-sans">
      <InstitutionSectionNav section="liveMonitor" />
      <RoutePlaceholder
        label={"تفاصيل الجلسة المباشرة"}
        description={
          "هذه الصفحة مخصصة لـتفاصيل الجلسة المباشرة، ويحتاج تنفيذها إلى ربط تفاصيل السجل وصلاحياته بمصدر البيانات الحالي."
        }
        backHref={"/institution/live-monitor"}
        backLabel="العودة إلى الجلسات المباشرة"
      />
    </div>
  );
}
