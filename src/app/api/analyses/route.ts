import { NextResponse } from "next/server";

import { ProviderFailure } from "../../../server/ai/provider";
import type { AiProvider } from "../../../server/ai/provider";
import {
  createWorkersAiProvider,
  type WorkersAiBinding,
} from "../../../server/ai/workers-ai-provider";
import { D1NeuronQuota } from "../../../server/quota/d1-quota";
import { D1ProfileFacts } from "../../../server/profile/d1-profile-facts";
import { D1EligibilityGates } from "../../../server/gates/d1-eligibility-gates";
import { runAnalysis } from "../../../server/analysis/pipeline";
import { requireOwner } from "../../../server/auth/require-owner";
import type { AnalysisResult, ProfileFactRef } from "../../../server/analysis/types";

interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ success?: boolean }>;
}

interface D1Database {
  prepare(query: string): D1Statement;
}

async function buildDependencies(
  env: { DB: unknown; AI: unknown },
  userId: string,
  correlationId: string,
): Promise<{
  provider: AiProvider;
  profileFacts: ProfileFactRef[];
  gateConfig: Awaited<ReturnType<D1EligibilityGates["get"]>>;
}> {
  const database = env.DB as D1Database;
  const ai = env.AI as unknown;

  const profileRepository = new D1ProfileFacts(database);
  const facts = await profileRepository.list(userId);

  const gatesRepository = new D1EligibilityGates(database);
  const gateConfig = await gatesRepository.seedIfEmpty(userId);

  const quota = new D1NeuronQuota(database);
  const provider = createWorkersAiProvider(ai as WorkersAiBinding, quota, {
    correlationId,
  });

  return {
    provider,
    profileFacts: facts,
    gateConfig,
  };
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

  const correlationId = request.headers.get("cf-ray") ?? crypto.randomUUID();
  const deps = await buildDependencies(env, session.user.id, correlationId);

  let result: AnalysisResult;
  try {
    result = await runAnalysis(body, deps, {});
  } catch (error) {
    if (error instanceof Error) {
      return NextResponse.json(
        {
          error: error.message,
          ...(error instanceof ProviderFailure
            ? {
                diagnostic: {
                  correlationId,
                  code: error.code,
                  stage: error.stage,
                  operation: error.operation,
                },
              }
            : {}),
          version: env.VERSION,
        },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: "Analysis failed.", version: env.VERSION },
      { status: 400 },
    );
  }

  return NextResponse.json({ result, version: env.VERSION });
}
