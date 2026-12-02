import { requireRole } from "@/lib/require-role";
import { serviceResponse, readJson } from "@/lib/service-response";
import { revokeCertificate } from "@revolab/backend/services/certificates";

export async function POST(request, { params }) {
  const { response } = await requireRole("ADMIN");
  if (response) return response;
  const { id } = await params;
  const { reason } = await readJson(request);
  return serviceResponse(await revokeCertificate(id, reason), { notFound: "Certificado no encontrado" });
}
