import { requireRole } from "@/lib/require-role";
import { serviceResponse, readJson } from "@/lib/service-response";
import { listLessonQuestions, askLessonQuestion } from "@revolab/backend/services/lesson-questions";

const viewerOf = (session) => ({ id: session.user.id, role: session.user.role });

export async function GET(_request, { params }) {
  const { session, response } = await requireRole();
  if (response) return response;
  const { id } = await params;
  return serviceResponse(await listLessonQuestions(id, viewerOf(session)), {
    notFound: "Lección no encontrada",
  });
}

export async function POST(request, { params }) {
  const { session, response } = await requireRole();
  if (response) return response;
  const { id } = await params;
  const { body } = await readJson(request);
  return serviceResponse(await askLessonQuestion(id, viewerOf(session), body), {
    notFound: "Lección no encontrada",
    status: 201,
  });
}
