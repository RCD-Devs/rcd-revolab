import { NextResponse } from "next/server";

// Traduce el resultado de un service a HTTP: null = 404, { accessDenied } =
// 403, { errors } = 400 con la lista, { error, status? } = 400 (o status).
export function serviceResponse(result, { notFound = "No encontrado", status = 200 } = {}) {
  if (!result) return NextResponse.json({ error: notFound }, { status: 404 });
  if (result.accessDenied) return NextResponse.json({ error: result.message }, { status: 403 });
  if (result.errors) {
    return NextResponse.json(
      { error: result.error ?? "Revisa lo que falta.", errors: result.errors },
      { status: 400 },
    );
  }
  if (result.error) return NextResponse.json({ error: result.error }, { status: result.status ?? 400 });
  return NextResponse.json(result, { status });
}

export async function readJson(request) {
  return request.json().catch(() => ({}));
}
