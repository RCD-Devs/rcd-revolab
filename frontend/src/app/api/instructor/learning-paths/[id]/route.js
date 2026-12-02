import { requireRole } from "@/lib/require-role";
import { serviceResponse, readJson } from "@/lib/service-response";
import { saveLearningPath, deleteLearningPath } from "@revolab/backend/services/learning-paths";

const actorOf = (session) => ({ id: session.user.id, role: session.user.role });

export async function PUT(request, { params }) {
  const { session, response } = await requireRole("INSTRUCTOR", "ADMIN");
  if (response) return response;
  const { id } = await params;
  return serviceResponse(await saveLearningPath(actorOf(session), id, await readJson(request)), {
    notFound: "Ruta no encontrada",
  });
}

export async function DELETE(_request, { params }) {
  const { session, response } = await requireRole("INSTRUCTOR", "ADMIN");
  if (response) return response;
  const { id } = await params;
  return serviceResponse(await deleteLearningPath(actorOf(session), id), {
    notFound: "Ruta no encontrada",
  });
}
