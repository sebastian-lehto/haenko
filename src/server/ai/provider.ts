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

export class ProviderFailure extends Error {
  readonly code: ProviderFailureCode;

  constructor(
    code: ProviderFailureCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "ProviderFailure";
    this.code = code;
  }
}

export interface AiProviderRequest<T> {
  prompt: string;
  schema: z.ZodType<T>;
  timeoutMs?: number;
}

export interface AiProvider {
  generateJson<T>(request: AiProviderRequest<T>): Promise<T>;
}
