import { NextResponse } from "next/server";
import { readFileByKey } from "@revolab/backend/integrations/storage/local-storage";

// Solo existe para STORAGE_PROVIDER=local (desarrollo). Con R2 los archivos
// se sirven desde el bucket, y esta ruta no debe exponer nada.
export async function GET(_request, { params }) {
  if (process.env.STORAGE_PROVIDER !== "local") {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  const { path: segments } = await params;
  const key = segments.join("/");

  try {
    const buffer = await readFileByKey(key);
    return new NextResponse(buffer);
  } catch (error) {
    if (error.code === "ENOENT") {
      return NextResponse.json({ error: "Archivo no encontrado" }, { status: 404 });
    }
    throw error;
  }
}
