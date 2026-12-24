import { NextResponse } from "next/server";
import { requireOwner } from "../../../server/auth/require-owner";
import {
  createApplicationSchema,
  D1SavedApplications,
  type ApplicationDatabase,
} from "../../../server/applications/application";

export async function GET(request: Request) {
  const { env } = await import("cloudflare:workers");
  const session = await requireOwner(request, env);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const repository = new D1SavedApplications(env.DB as ApplicationDatabase);
  return NextResponse.json({ applications: await repository.list(session.user.id) });
}

export async function POST(request: Request) {
  const { env } = await import("cloudflare:workers");
  const session = await requireOwner(request, env);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = createApplicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid application." }, { status: 400 });
  }

  const repository = new D1SavedApplications(env.DB as ApplicationDatabase);
  const application = await repository.create(session.user.id, parsed.data);
  return NextResponse.json({ application }, { status: 201 });
}
