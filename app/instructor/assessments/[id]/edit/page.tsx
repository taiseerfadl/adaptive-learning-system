import { AssessmentForm } from "@/components/assessment-builder/assessment-form";

interface EditInstructorAssessmentPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditInstructorAssessmentPage({
  params,
}: EditInstructorAssessmentPageProps) {
  const { id } = await params;
  const assessmentId = /^\d+$/.test(id) ? Number.parseInt(id, 10) : Number.NaN;

  return (
    <AssessmentForm
      mode="edit"
      assessmentId={assessmentId}
      returnPath="/instructor/assessments"
    />
  );
}
