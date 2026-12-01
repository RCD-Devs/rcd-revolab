import { NextResponse } from "next/server";
import { checkUpload } from "@revolab/backend/validations/upload";
import { requireRole } from "@/lib/require-role";
import { updateProfileAvatar } from "@revolab/backend/services/profile";

export async function POST(request) {
  const { session, response } = await requireRole();
  if (response) return response;

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");

  if (!file || typeof file === "string") {
    return NextResponse.json({ error: "Falta el archivo 'file'" }, { status: 400 });
  }

  const invalid = checkUpload("avatar", { type: file.type, size: file.size });
  if (invalid) {
    return NextResponse.json({ error: invalid.error }, { status: invalid.status });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const result = await updateProfileAvatar(session.user.id, buffer, file.type);
  return NextResponse.json(result);
}
