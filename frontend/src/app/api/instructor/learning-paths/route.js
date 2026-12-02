import { NextResponse } from "next/server";
import { requireRole } from "@/lib/require-role";
import { serviceResponse, readJson } from "@/lib/service-response";
import { listManagedPaths, saveLearningPath } from "@revolab/backend/services/learning-paths";

const actorOf = (session) => ({ id: session.user.id, role: session.user.role });

export async function GET() {
  const { session, response } = await requireRole("INSTRUCTOR", "ADMIN");
  if (response) return response;
  return NextResponse.json({ paths: await listManagedPaths(actorOf(session)) });
}

export async function POST(request) {
  const { session, response } = await requireRole("INSTRUCTOR", "ADMIN");
  if (response) return response;
  return serviceResponse(await saveLearningPath(actorOf(session), null, await readJson(request)), {
    status: 201,
  });
}
