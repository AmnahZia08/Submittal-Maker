import { NextResponse } from "next/server";

type Body = { identifier?: string; password?: string };

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid request." }, { status: 400 });
  }

  const identifier = typeof body.identifier === "string" ? body.identifier.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  const userName = process.env.USER_NAME?.trim() ?? "";
  const userPassword = process.env.PASSWORD ?? "";

  const adminUser = process.env.ADMIN_USER?.trim() ?? "";
  const adminPassword = process.env.ADMIN_PASSWORD ?? "";

  if (!userName || !userPassword) {
    return NextResponse.json(
      { ok: false, message: "Server login is not configured." },
      { status: 500 },
    );
  }

  if (identifier === userName && password === userPassword) {
    return NextResponse.json({ ok: true as const, role: "user" as const });
  }

  if (adminUser && adminPassword && identifier === adminUser && password === adminPassword) {
    return NextResponse.json({ ok: true as const, role: "admin" as const });
  }

  return NextResponse.json({ ok: false as const, message: "Invalid credentials." }, { status: 401 });
}
