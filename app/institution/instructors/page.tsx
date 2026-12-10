import { TrainersManager, InstitutionSectionNav } from "@/components/institution";

export default function InstitutionInstructorsPage() {
  return (
    <div className="space-y-6 font-sans">
      <InstitutionSectionNav section="instructors" />
      <TrainersManager />
    </div>
  );
}
