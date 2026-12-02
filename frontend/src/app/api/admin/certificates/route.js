import { NextResponse } from "next/server";
import { requireRole } from "@/lib/require-role";
import { listCertificatesForAdmin } from "@revolab/backend/services/certificates";

export async function GET(request) {
  const { response } = await requireRole("ADMIN");
  if (response) return response;
  const search = new URL(request.url).searchParams.get("q") ?? "";
  return NextResponse.json({ certificates: await listCertificatesForAdmin({ search }) });
}
