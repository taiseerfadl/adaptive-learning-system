import { AssessmentForm } from "@/components/assessment-builder/assessment-form";

interface EditInstitutionAssessmentPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditInstitutionAssessmentPage({
  params,
}: EditInstitutionAssessmentPageProps) {
  const { id } = await params;
  const assessmentId = /^\d+$/.test(id) ? Number.parseInt(id, 10) : Number.NaN;

  return (
    <AssessmentForm
      mode="edit"
      assessmentId={assessmentId}
      returnPath="/institution/assessments"
    />
  );
}
