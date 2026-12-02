import AccessDenied from "@/components/access-denied";
import { notFound } from "next/navigation";
import CourseExamPage from "@/components/courses/course-exam-page";
import { auth } from "@/auth";
import { getCourseDetail } from "@revolab/backend/services/courses";
import { getCourseExam } from "@revolab/backend/services/quiz";

export default async function ExamPage({ params }) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) notFound();

  const [course, exam] = await Promise.all([
    getCourseDetail(id, { id: session.user.id, role: session.user.role }),
    getCourseExam(id, session.user.id, session.user.role),
  ]);

  if (!course || !exam) {
    notFound();
  }

  if (exam.accessDenied) {
    return <AccessDenied message={exam.message} href={`/cursos/${id}`} />;
  }

  return (
    <CourseExamPage
      examData={{
        course: { id: course.id, title: course.title },
        exam,
        lastLessonPath: course.lastLessonPath,
      }}
    />
  );
}
