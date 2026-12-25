import { redirect } from "next/navigation";

export default async function InstructorCourseContentRedirectPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  redirect(`/instructor/my-courses/${courseId}/modules`);
}
