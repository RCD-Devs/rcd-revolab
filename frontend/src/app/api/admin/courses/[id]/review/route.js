import { requireRole } from "@/lib/require-role";
import { serviceResponse, readJson } from "@/lib/service-response";
import { reviewCourse } from "@revolab/backend/services/instructor-courses";

// { decision: "approve" | "reject", note? }
export async function POST(request, { params }) {
  const { session, response } = await requireRole("ADMIN");
  if (response) return response;
  const { id } = await params;
  const result = await reviewCourse(id, session.user.id, await readJson(request));
  return serviceResponse(result && !result.error && !result.errors ? { course: result } : result, {
    notFound: "Curso no encontrado",
  });
}
