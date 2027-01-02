import { StudentAssessmentRunnerPageContent } from "@/components/student/assessment-runner";

export default async function StudentAssessmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const assessmentId = parseInt(id, 10);

  return <StudentAssessmentRunnerPageContent assessmentId={assessmentId} />;
}
