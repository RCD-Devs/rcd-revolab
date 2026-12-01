import { NextResponse } from "next/server";
import { requireRole } from "@/lib/require-role";
import { createLessonVideoUploadUrl } from "@revolab/backend/services/instructor-courses";
import { checkUpload } from "@revolab/backend/validations/upload";

export async function POST(request, { params }) {
  const { session, response } = await requireRole("INSTRUCTOR", "ADMIN");
  if (response) return response;

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const contentType = body?.contentType;
  const size = body?.size;

  if (!contentType || typeof size !== "number") {
    return NextResponse.json({ error: "Falta 'contentType' o 'size'" }, { status: 400 });
  }

  const invalid = checkUpload("video", { type: contentType, size });
  if (invalid) {
    return NextResponse.json({ error: invalid.error }, { status: invalid.status });
  }

  const isAdmin = session.user.role === "ADMIN";
  const result = await createLessonVideoUploadUrl(id, session.user.id, contentType, size, isAdmin);

  if (!result) {
    return NextResponse.json({ error: "Lección no encontrada" }, { status: 404 });
  }

  return NextResponse.json(result);
}
