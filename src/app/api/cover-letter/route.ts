import { NextResponse } from "next/server";

import { ProviderFailure } from "../../../server/ai/provider";
import {
  createWorkersAiProvider,
  type WorkersAiBinding,
} from "../../../server/ai/workers-ai-provider";
import { D1NeuronQuota } from "../../../server/quota/d1-quota";
import { D1ProfileFacts } from "../../../server/profile/d1-profile-facts";
import {
  CoverLetterLanguageChoiceRequired,
  generateLetter,
} from "../../../server/letter/letter";
import { requireOwner } from "../../../server/auth/require-owner";
import { coverLetterInputSchema } from "../../../server/letter/letter";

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

  const parsed = coverLetterInputSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const { analysis } = parsed.data;
  const correlationId = request.headers.get("cf-ray") ?? crypto.randomUUID();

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
  const provider = createWorkersAiProvider(ai as WorkersAiBinding, quota, {
    correlationId,
  });

  let result;
  try {
    result = await generateLetter(provider, profileFacts, parsed.data);
  } catch (error) {
    if (error instanceof CoverLetterLanguageChoiceRequired) {
      return NextResponse.json(
        { error: error.message, needsChoice: true, version: env.VERSION },
        { status: 400 },
      );
    }
    if (error instanceof ProviderFailure) {
      const status =
        error.code === "QUOTA_EXCEEDED"
          ? 429
          : error.code === "QUOTA_UNAVAILABLE"
            ? 503
            : error.code === "TIMEOUT"
              ? 504
              : 502;
      return NextResponse.json(
        {
          error: error.message,
          diagnostic: {
            correlationId,
            code: error.code,
            stage: error.stage,
            operation: error.operation,
          },
          version: env.VERSION,
        },
        { status },
      );
    }
    return NextResponse.json(
      { error: "Cover-letter generation failed.", version: env.VERSION },
      { status: 500 },
    );
  }

  return NextResponse.json({ result, version: env.VERSION });
}
