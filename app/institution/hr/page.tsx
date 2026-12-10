import { HrManager, InstitutionSectionNav } from "@/components/institution";

export default function InstitutionHrPage() {
  return (
    <div className="space-y-6 font-sans">
      <InstitutionSectionNav section="hr" />
      <HrManager />
    </div>
  );
}
