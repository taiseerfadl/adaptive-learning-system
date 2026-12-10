import { CoursesManager, InstitutionSectionNav } from "@/components/institution";

export default function InstitutionCoursesPage() {
  return (
    <div className="space-y-6 font-sans">
      <InstitutionSectionNav section="courses" />
      <CoursesManager />
    </div>
  );
}
