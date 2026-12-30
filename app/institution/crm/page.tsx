import { CrmManager, InstitutionSectionNav } from "@/components/institution";

export default function InstitutionCrmPage() {
  return (
    <div className="space-y-6 font-sans">
      <InstitutionSectionNav section="crm" />
      <CrmManager />
    </div>
  );
}
