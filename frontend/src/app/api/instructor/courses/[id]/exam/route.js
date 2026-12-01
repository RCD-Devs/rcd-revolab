import { NextResponse } from "next/server";
import { requireRole } from "@/lib/require-role";
import {
  getCourseExamForEdit,
  saveCourseExam,
  deleteCourseExam,
} from "@revolab/backend/services/instructor-courses";

const NOT_FOUND = { error: "Curso no encontrado" };

// Examen final del curso, con respuestas correctas: solo dueño o admin.
export async function GET(_request, { params }) {
  const { session, response } = await requireRole("INSTRUCTOR", "ADMIN");
  if (response) return response;

  const { id } = await params;
  const result = await getCourseExamForEdit(id, session.user.id, session.user.role === "ADMIN");
  if (!result) return NextResponse.json(NOT_FOUND, { status: 404 });
  return NextResponse.json(result);
}

export async function PUT(request, { params }) {
  const { session, response } = await requireRole("INSTRUCTOR", "ADMIN");
  if (response) return response;

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const result = await saveCourseExam(id, session.user.id, body, session.user.role === "ADMIN");

  if (!result) return NextResponse.json(NOT_FOUND, { status: 404 });
  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json(result);
}

export async function DELETE(_request, { params }) {
  const { session, response } = await requireRole("INSTRUCTOR", "ADMIN");
  if (response) return response;

  const { id } = await params;
  const result = await deleteCourseExam(id, session.user.id, session.user.role === "ADMIN");

  if (!result) return NextResponse.json(NOT_FOUND, { status: 404 });
  if (result.error) return NextResponse.json({ error: result.error }, { status: 409 });
  return NextResponse.json(result);
}
