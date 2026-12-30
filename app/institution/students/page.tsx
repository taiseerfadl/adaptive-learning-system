import { StudentsManager, InstitutionSectionNav } from "@/components/institution";

export default function InstitutionStudentsPage() {
  return (
    <div className="space-y-6 font-sans">
      <InstitutionSectionNav section="students" />
      <StudentsManager />
    </div>
  );
}
