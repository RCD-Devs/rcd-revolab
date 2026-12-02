import { requireRole } from "@/lib/require-role";
import { serviceResponse } from "@/lib/service-response";
import { deleteLessonComment } from "@revolab/backend/services/lesson-questions";

export async function DELETE(_request, { params }) {
  const { session, response } = await requireRole();
  if (response) return response;
  const { id } = await params;
  return serviceResponse(
    await deleteLessonComment(id, { id: session.user.id, role: session.user.role }),
  );
}
