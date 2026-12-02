import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getRecommendedCourses } from "@revolab/backend/services/courses";

export async function GET() {
  const session = await auth();
  const courses = await getRecommendedCourses(session?.user?.id ?? null);
  return NextResponse.json({ courses });
}
