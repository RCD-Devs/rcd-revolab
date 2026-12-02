import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { dropEnrollment, enrollInCourse } from "@revolab/backend/services/enrollment";

// "Inscribirme" (o volver a inscribirse tras cancelar).
export async function POST(_request, { params }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { id } = await params;
  const result = await enrollInCourse(session.user.id, session.user.role, id);

  if (!result) {
    return NextResponse.json({ error: "Curso no encontrado" }, { status: 404 });
  }
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 403 });
  }

  return NextResponse.json(result, { status: 201 });
}

export async function DELETE(_request, { params }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { id } = await params;
  const result = await dropEnrollment(session.user.id, id);

  if (!result.dropped) {
    return NextResponse.json({ error: "No estás inscrito en este curso" }, { status: 404 });
  }

  return NextResponse.json(result);
}
