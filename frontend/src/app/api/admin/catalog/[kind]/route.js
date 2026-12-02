import { NextResponse } from "next/server";
import { requireRole } from "@/lib/require-role";
import { serviceResponse, readJson } from "@/lib/service-response";
import { listCatalogForAdmin, createCatalogItem } from "@revolab/backend/services/categories";

// kind: "categories" | "departments"
export async function GET(_request, { params }) {
  const { response } = await requireRole("ADMIN");
  if (response) return response;
  const { kind } = await params;
  const items = await listCatalogForAdmin(kind);
  if (!items) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  return NextResponse.json({ items });
}

export async function POST(request, { params }) {
  const { response } = await requireRole("ADMIN");
  if (response) return response;
  const { kind } = await params;
  return serviceResponse(await createCatalogItem(kind, await readJson(request)), { status: 201 });
}
