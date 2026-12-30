import { FinanceManager, InstitutionSectionNav } from "@/components/institution";

export default function InstitutionFinancePage() {
  return (
    <div className="space-y-6 font-sans">
      <InstitutionSectionNav section="finance" />
      <FinanceManager />
    </div>
  );
}
