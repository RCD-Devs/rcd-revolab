import { NextResponse } from "next/server";
import { requireRole } from "@/lib/require-role";
import { listRanks } from "@revolab/backend/services/ranks";

export async function GET() {
  const { response } = await requireRole();
  if (response) return response;
  return NextResponse.json({ ranks: await listRanks() });
}
