import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { listLearningPaths } from "@revolab/backend/services/learning-paths";

export async function GET() {
  const session = await auth();
  return NextResponse.json({ paths: await listLearningPaths(session?.user?.id ?? null) });
}
