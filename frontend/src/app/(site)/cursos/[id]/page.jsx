import { cache } from "react";
import { notFound } from "next/navigation";
import CourseDetailPage from "@/components/courses/course-detail-page";
import { auth } from "@/auth";
import {
  getCourseDetail as getCourseDetailUncached,
  getCourseModules as getCourseModulesUncached,
} from "@revolab/backend/services/courses";

// generateMetadata y el componente de la ruta corren ambos por request:
// sin memoizar, cada navegación dispara la consulta (con joins) dos veces.
const getCourseDetail = cache(getCourseDetailUncached);
const getCourseModules = cache(getCourseModulesUncached);

// La ficha es publica; con sesion se suma el estado del visitante
// (inscripcion, avance, certificado) y la vista previa de borradores.
// cache(): mismo objeto en metadata y pagina, asi los getCourse* de arriba
// tambien se deduplican (cache compara argumentos por identidad).
const getViewer = cache(async () => {
  const session = await auth();
  return session?.user?.id ? { id: session.user.id, role: session.user.role } : null;
});

export async function generateMetadata({ params }) {
  const { id } = await params;
  const course = await getCourseDetail(id, await getViewer());

  if (!course) {
    return { title: "Curso no encontrado" };
  }

  return {
    title: course.title,
    description: course.description,
  };
}

export default async function CourseDetailRoute({ params }) {
  const { id } = await params;
  const viewer = await getViewer();
  const [course, modules] = await Promise.all([
    getCourseDetail(id, viewer),
    getCourseModules(id, viewer),
  ]);

  if (!course) {
    notFound();
  }

  return <CourseDetailPage course={course} modules={modules ?? []} />;
}
