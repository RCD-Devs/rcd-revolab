import { NextResponse } from "next/server";
import { requireRole } from "@/lib/require-role";
import { getLessonQuizForEdit, saveLessonQuiz } from "@revolab/backend/services/instructor-courses";

// Quiz de una leccion, con respuestas correctas: solo para su instructor o un admin.
export async function GET(_request, { params }) {
  const { session, response } = await requireRole("INSTRUCTOR", "ADMIN");
  if (response) return response;

  const { id } = await params;
  const result = await getLessonQuizForEdit(id, session.user.id, session.user.role === "ADMIN");
  if (!result) {
    return NextResponse.json({ error: "Lección no encontrada" }, { status: 404 });
  }
  return NextResponse.json(result);
}

// Reemplaza el quiz completo (titulo, umbral, preguntas y opciones).
export async function PUT(request, { params }) {
  const { session, response } = await requireRole("INSTRUCTOR", "ADMIN");
  if (response) return response;

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const result = await saveLessonQuiz(id, session.user.id, body, session.user.role === "ADMIN");

  if (!result) {
    return NextResponse.json({ error: "Lección no encontrada" }, { status: 404 });
  }
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  return NextResponse.json(result);
}
