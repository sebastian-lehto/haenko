import { NextResponse } from "next/server";
import { requireOwner } from "../../../../server/auth/require-owner";
import {
  D1SavedApplications,
  updateApplicationSchema,
  type ApplicationDatabase,
} from "../../../../server/applications/application";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  const { env } = await import("cloudflare:workers");
  const session = await requireOwner(request, env);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const application = await new D1SavedApplications(env.DB as ApplicationDatabase).get(session.user.id, id);
  if (!application) return NextResponse.json({ error: "Saved application not found." }, { status: 404 });
  return NextResponse.json({ application });
}

export async function PATCH(request: Request, { params }: Context) {
  const { env } = await import("cloudflare:workers");
  const session = await requireOwner(request, env);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = updateApplicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid application." }, { status: 400 });
  }
  const application = await new D1SavedApplications(env.DB as ApplicationDatabase)
    .update(session.user.id, id, parsed.data);
  if (!application) return NextResponse.json({ error: "Saved application not found." }, { status: 404 });
  return NextResponse.json({ application });
}

export async function DELETE(request: Request, { params }: Context) {
  const { env } = await import("cloudflare:workers");
  const session = await requireOwner(request, env);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const deleted = await new D1SavedApplications(env.DB as ApplicationDatabase)
    .delete(session.user.id, id);
  if (!deleted) return NextResponse.json({ error: "Saved application not found." }, { status: 404 });
  return NextResponse.json({ deleted: true });
}
