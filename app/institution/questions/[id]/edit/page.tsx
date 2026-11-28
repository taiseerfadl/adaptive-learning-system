import { QuestionForm } from "@/components/question-bank/question-form";

interface EditInstitutionQuestionPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditInstitutionQuestionPage({
  params,
}: EditInstitutionQuestionPageProps) {
  const { id } = await params;
  const questionId = /^\d+$/.test(id) ? Number.parseInt(id, 10) : Number.NaN;

  return (
    <QuestionForm
      mode="edit"
      questionId={questionId}
      returnPath="/institution/questions"
    />
  );
}
