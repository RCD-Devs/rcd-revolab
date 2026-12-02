import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getCertificatePdf } from "@revolab/backend/services/certificates";

// El PDF se genera en cada descarga a partir de la BD (no vive en storage).
export async function GET(_request, { params }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { id } = await params;
  const pdf = await getCertificatePdf(id, session.user.id);

  if (!pdf) {
    return NextResponse.json({ error: "Certificado no encontrado" }, { status: 404 });
  }

  return new NextResponse(pdf.bytes, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${pdf.fileName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
