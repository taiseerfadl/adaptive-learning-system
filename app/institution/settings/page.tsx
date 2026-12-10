import { InstitutionSettingsView, InstitutionSectionNav } from "@/components/institution";

export default function InstitutionSettingsPage() {
  return (
    <div className="space-y-6 font-sans">
      <InstitutionSectionNav section="institution" />
      <InstitutionSettingsView />
    </div>
  );
}
