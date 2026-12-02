import { NextResponse } from "next/server";
import { requireRole } from "@/lib/require-role";
import { publishCourse } from "@revolab/backend/services/instructor-courses";

export async function POST(_request, { params }) {
  const { session, response } = await requireRole("INSTRUCTOR", "ADMIN");
  if (response) return response;

  const { id } = await params;
  const isAdmin = session.user.role === "ADMIN";
  const course = await publishCourse(id, session.user.id, isAdmin);

  if (!course) {
    return NextResponse.json({ error: "Curso no encontrado" }, { status: 404 });
  }
  if (course.errors) {
    return NextResponse.json(
      { error: "El curso todavía no se puede publicar.", errors: course.errors },
      { status: 400 },
    );
  }

  return NextResponse.json({ course });
}
