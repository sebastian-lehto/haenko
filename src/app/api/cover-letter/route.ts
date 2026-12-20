import { NextResponse } from "next/server";
import { z } from "zod";

import {
  createWorkersAiProvider,
  type WorkersAiBinding,
} from "../../../server/ai/workers-ai-provider";
import { D1NeuronQuota } from "../../../server/quota/d1-quota";
import { D1ProfileFacts } from "../../../server/profile/d1-profile-facts";
import { generateLetter } from "../../../server/letter/letter";
import { requireOwner } from "../../../server/auth/require-owner";
import type { CoverLetterInput } from "../../../server/letter/letter";
import type { AnalysisResult } from "../../../server/analysis/types";

interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ success?: boolean }>;
}

interface D1Database {
  prepare(query: string): D1Statement;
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

  const parsed = z
    .object({
      analysis: z.custom<AnalysisResult>(),
      motivation: z.string().max(1_000).optional(),
      language: z.enum(["fi", "en", "ask"]).optional(),
    })
    .safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const { analysis } = parsed.data;

  // Cover letters are only generated for Apply/Maybe results unless the user
  // explicitly overrides a Skip. The caller must assert the override.
  if (analysis.verdict === "skip") {
    return NextResponse.json(
      {
        error:
          "Cover letters are not generated for Skip results. Re-evaluate after an explicit gate override.",
      },
      { status: 403 },
    );
  }

  const database = env.DB as D1Database;
  const ai = env.AI as unknown;

  const profileRepository = new D1ProfileFacts(database);
  const profileFacts = await profileRepository.list(session.user.id);

  const quota = new D1NeuronQuota(database);
  const provider = createWorkersAiProvider(ai as WorkersAiBinding, quota);

  let result;
  try {
    result = await generateLetter(provider, profileFacts, parsed.data);
  } catch (error) {
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Letter generation failed." }, { status: 400 });
  }

  return NextResponse.json({ result });
}
