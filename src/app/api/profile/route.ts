import { NextResponse } from "next/server";

import { profileFactInputSchema } from "../../../server/profile/profile-fact";
import { D1ProfileFacts } from "../../../server/profile/d1-profile-facts";
import {
  PROFILE_POLISH_SEED,
  PROFILE_SEED,
} from "../../../server/profile/profile-seed";
import { requireOwner } from "../../../server/auth/require-owner";

export async function GET(request: Request) {
  const { env } = await import("cloudflare:workers");
  const session = await requireOwner(request, env);

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const repository = new D1ProfileFacts(env.DB);
  await repository.seedIfEmpty(session.user.id, PROFILE_SEED);
  const facts = await repository.seedMissing(session.user.id, PROFILE_POLISH_SEED);

  return NextResponse.json({ facts });
}

export async function POST(request: Request) {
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

  const repository = new D1ProfileFacts(env.DB);
  const fact = await repository.create(
    session.user.id,
    crypto.randomUUID(),
    parsed.data,
  );

  return NextResponse.json({ fact }, { status: 201 });
}
