import { NextResponse } from "next/server";
import { requireRole } from "@/lib/require-role";
import { upload } from "@revolab/backend/integrations/storage/local-storage";

// Solo para STORAGE_PROVIDER=local: hace de "subida directa" cuando no hay
// bucket real, reemplazando al PUT prefirmado que se usa contra R2. Antes
// cualquier sesion podia escribir cualquier key; ahora solo instructor/admin
// y solo bajo lessons/ (el unico caller es la subida de video de leccion).
export async function PUT(request, { params }) {
  if (process.env.STORAGE_PROVIDER !== "local") {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  const { response } = await requireRole("INSTRUCTOR", "ADMIN");
  if (response) return response;

  const { path: segments } = await params;
  const key = segments.join("/");
  if (!key.startsWith("lessons/")) {
    return NextResponse.json({ error: "Key no permitida" }, { status: 403 });
  }

  const buffer = Buffer.from(await request.arrayBuffer());
  await upload(key, buffer);

  return new NextResponse(null, { status: 200 });
}
