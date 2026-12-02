import { requireRole } from "@/lib/require-role";
import { serviceResponse, readJson } from "@/lib/service-response";
import { renameCatalogItem, deleteCatalogItem } from "@revolab/backend/services/categories";

export async function PATCH(request, { params }) {
  const { response } = await requireRole("ADMIN");
  if (response) return response;
  const { kind, itemId } = await params;
  return serviceResponse(await renameCatalogItem(kind, itemId, await readJson(request)));
}

export async function DELETE(_request, { params }) {
  const { response } = await requireRole("ADMIN");
  if (response) return response;
  const { kind, itemId } = await params;
  return serviceResponse(await deleteCatalogItem(kind, itemId));
}
