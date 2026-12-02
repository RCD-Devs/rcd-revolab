import { NextResponse } from "next/server";
import { checkUpload } from "@revolab/backend/validations/upload";
import { requireRole } from "@/lib/require-role";
import { uploadLessonMaterial } from "@revolab/backend/services/instructor-courses";

export async function POST(request, { params }) {
  const { session, response } = await requireRole("INSTRUCTOR", "ADMIN");
  if (response) return response;

  const { id } = await params;
  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");

  if (!file || typeof file === "string") {
    return NextResponse.json({ error: "Falta el archivo 'file'" }, { status: 400 });
  }

  const invalid = checkUpload("material", { type: file.type, size: file.size });
  if (invalid) {
    return NextResponse.json({ error: invalid.error }, { status: invalid.status });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const isAdmin = session.user.role === "ADMIN";
  const material = await uploadLessonMaterial(
    id,
    session.user.id,
    buffer,
    file.type,
    file.name,
    isAdmin,
  );

  if (!material) {
    return NextResponse.json({ error: "Lección no encontrada" }, { status: 404 });
  }

  return NextResponse.json({ material }, { status: 201 });
}
