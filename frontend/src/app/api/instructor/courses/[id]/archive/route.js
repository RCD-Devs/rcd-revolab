import { requireRole } from "@/lib/require-role";
import { serviceResponse, readJson } from "@/lib/service-response";
import { setCourseArchived } from "@revolab/backend/services/instructor-courses";

// { archived: true } archiva; { archived: false } lo vuelve a publicar.
export async function POST(request, { params }) {
  const { session, response } = await requireRole("INSTRUCTOR", "ADMIN");
  if (response) return response;
  const { id } = await params;
  const { archived } = await readJson(request);
  const isAdmin = session.user.role === "ADMIN";
  const result = await setCourseArchived(id, session.user.id, archived !== false, isAdmin);
  return serviceResponse(result && !result.error ? { course: result } : result, {
    notFound: "Curso no encontrado",
  });
}
