import { requireRole } from "@/lib/require-role";
import { serviceResponse, readJson } from "@/lib/service-response";
import { replyToLessonQuestion } from "@revolab/backend/services/lesson-questions";

export async function POST(request, { params }) {
  const { session, response } = await requireRole();
  if (response) return response;
  const { id } = await params;
  const { body } = await readJson(request);
  return serviceResponse(
    await replyToLessonQuestion(id, { id: session.user.id, role: session.user.role }, body),
    { notFound: "Pregunta no encontrada", status: 201 },
  );
}
