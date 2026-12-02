import { requireRole } from "@/lib/require-role";
import { serviceResponse, readJson } from "@/lib/service-response";
import { rateCourse } from "@revolab/backend/services/ratings";

// { stars: 1-5, comment? }
export async function PUT(request, { params }) {
  const { session, response } = await requireRole();
  if (response) return response;
  const { id } = await params;
  return serviceResponse(await rateCourse(session.user.id, id, await readJson(request)), {
    notFound: "Curso no encontrado",
  });
}
