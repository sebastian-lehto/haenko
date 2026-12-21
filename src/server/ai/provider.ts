import "server-only";

import { z } from "zod";

export const WORKERS_AI_MODEL =
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast" as const;

export const PROVIDER_FAILURE_CODES = [
  "INVALID_REQUEST",
  "QUOTA_EXCEEDED",
  "QUOTA_UNAVAILABLE",
  "PROVIDER_ERROR",
  "TIMEOUT",
  "MALFORMED_OUTPUT",
] as const;

export type ProviderFailureCode = (typeof PROVIDER_FAILURE_CODES)[number];

export type ProviderFailureStage =
  | "provider_call"
  | "response_envelope"
  | "json_parse"
  | "output_schema";

export class ProviderFailure extends Error {
  readonly code: ProviderFailureCode;
  readonly stage?: ProviderFailureStage;
  readonly operation?: string;

  constructor(
    code: ProviderFailureCode,
    message: string,
    options?: ErrorOptions,
    context?: { stage?: ProviderFailureStage; operation?: string },
  ) {
    super(message, options);
    this.name = "ProviderFailure";
    this.code = code;
    this.stage = context?.stage;
    this.operation = context?.operation;
  }
}

export interface AiProviderRequest<T> {
  prompt: string;
  schema: z.ZodType<T>;
  timeoutMs?: number;
  operation?: string;
  attempt?: number;
}

export interface AiProvider {
  generateJson<T>(request: AiProviderRequest<T>): Promise<T>;
}
