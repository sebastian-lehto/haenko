import { NextResponse } from "next/server";

import { D1Preferences } from "../../../server/preferences/d1-preferences";
import { requireOwner } from "../../../server/auth/require-owner";
import { culturePreferencesSchema } from "../../../server/analysis/types";

export async function GET(request: Request) {
  const { env } = await import("cloudflare:workers");
  const session = await requireOwner(request, env);

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const repository = new D1Preferences(env.DB);
  const preferences = await repository.seedIfEmpty(session.user.id);

  return NextResponse.json({ preferences });
}

export async function PUT(request: Request) {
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

  const parsed = culturePreferencesSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid preferences", issues: parsed.error.issues },
      { status: 400 },
    );
  }
  const patch = parsed.data;
  const repository = new D1Preferences(env.DB);
  const current = await repository.get(session.user.id);

  const saved = await repository.set(session.user.id, {
    ...current,
    ...patch,
    weights: {
      ...current.weights,
      ...(patch.weights ?? {}),
    },
  });

  return NextResponse.json({ preferences: saved });
}
