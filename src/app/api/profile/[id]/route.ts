import { NextResponse } from "next/server";

import { requireOwner } from "../../../../server/auth/require-owner";
import { D1ProfileFacts } from "../../../../server/profile/d1-profile-facts";
import { profileFactInputSchema } from "../../../../server/profile/profile-fact";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { env } = await import("cloudflare:workers");
  const session = await requireOwner(request, env);

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
    throw error;
  }

  const parsed = profileFactInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid profile fact", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const { id } = await context.params;
  const repository = new D1ProfileFacts(env.DB);
  const fact = await repository.update(session.user.id, id, parsed.data);

  return NextResponse.json({ fact });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { env } = await import("cloudflare:workers");
  const session = await requireOwner(request, env);

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const repository = new D1ProfileFacts(env.DB);
  const deleted = await repository.delete(session.user.id, id);

  return NextResponse.json({ deleted });
}
