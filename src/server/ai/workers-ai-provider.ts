import "server-only";

import { z } from "zod";

import type { NeuronQuotaStore } from "../quota/d1-quota";
import { AI_QUOTA_POLICY } from "./quota-policy";
import {
  type AiProvider,
  type AiProviderRequest,
  type ProviderFailureStage,
  ProviderFailure,
  WORKERS_AI_MODEL,
} from "./provider";

export const REQUEST_NEURON_RESERVATION =
  AI_QUOTA_POLICY.reservationNeuronsPerCall;

const requestSchema = z
  .object({
    prompt: z.string().min(1).max(110_000),
    timeoutMs: z.number().int().positive().max(30_000).optional(),
    maxTokens: z.number().int().positive().max(4096).optional(),
  })
  .strict();

const workersAiResponseSchema = z.union([
  z
    .object({
      response: z.union([
        z.string().min(1),
        z.record(z.string(), z.unknown()),
      ]),
    })
    .passthrough(),
  z
    .object({
      choices: z
        .array(
          z
            .object({
              message: z
                .object({
                  content: z.string().min(1),
                })
                .passthrough(),
            })
            .passthrough(),
        )
        .min(1),
    })
    .passthrough(),
]);

export interface WorkersAiBinding {
  run(
    model: string,
    inputs: Record<string, unknown>,
    options?: { signal?: AbortSignal },
  ): Promise<unknown>;
}

export interface WorkersAiProviderOptions {
  timeoutMs?: number;
  clock?: () => Date;
  correlationId?: string;
}

function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function stripMarkdownFences(text: string): string {
  return text.replace(/^```(?:json)?\s*/, "").replace(/```\s*$/, "").trim();
}

function valueAtPath(value: unknown, path: PropertyKey[]): unknown {
  let current = value;
  for (const part of path) {
    if (current === null || typeof current !== "object") return undefined;
    const key = String(part);
    if (!Object.hasOwn(current, key)) return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

function valueType(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

function safeIssues(
  error: z.ZodError,
  input?: unknown,
): Array<Record<string, unknown>> {
  return error.issues.slice(0, 8).map((issue) => {
    const received = valueAtPath(input, issue.path);
    return {
      code: issue.code,
      path: issue.path.map((part) => {
        if (typeof part === "number") return part;
        return typeof part === "string" && /^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(part)
          ? part
          : "[other]";
      }),
      ...(issue.code === "unrecognized_keys"
        ? { extraKeyCount: issue.keys.length }
        : {}),
      ...(issue.code === "invalid_type"
        ? {
            expected: issue.expected,
            receivedType: valueType(received),
            ...(typeof received === "string"
              ? {
                  receivedLength: received.length,
                  receivedPreview: received.slice(0, 300),
                  receivedPreviewTruncated: received.length > 300,
                }
              : {}),
          }
        : {}),
    };
  });
}

function outputShape(value: unknown): Record<string, unknown> {
  if (typeof value === "string") {
    return { type: "string", characterCount: value.length };
  }
  if (Array.isArray(value)) return { type: "array", itemCount: value.length };
  if (value !== null && typeof value === "object") {
    return { type: "object", keyCount: Object.keys(value).length };
  }
  return { type: value === null ? "null" : typeof value };
}

function responseShape(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== "object") return outputShape(value);
  const record = value as Record<string, unknown>;
  if ("response" in record) {
    return { envelope: "response", ...outputShape(record.response) };
  }
  if (Array.isArray(record.choices)) {
    return { envelope: "choices", choiceCount: record.choices.length };
  }
  return { envelope: "unknown", ...outputShape(value) };
}

function logOutputFailure(args: {
  correlationId?: string;
  operation: string;
  attempt: number;
  stage: ProviderFailureStage;
  response?: unknown;
  parsedOutput?: unknown;
  issues?: z.ZodError;
  parsePosition?: number;
}): void {
  console.warn({
    event: "haenko_ai_output_rejected",
    correlationId: args.correlationId,
    operation: args.operation,
    attempt: args.attempt,
    stage: args.stage,
    ...(args.response === undefined ? {} : { response: responseShape(args.response) }),
    ...(args.parsedOutput === undefined ? {} : { parsedOutput: outputShape(args.parsedOutput) }),
    ...(args.issues === undefined
      ? {}
      : {
          issueCount: args.issues.issues.length,
          issues: safeIssues(args.issues, args.parsedOutput ?? args.response),
        }),
    ...(args.parsePosition === undefined ? {} : { parsePosition: args.parsePosition }),
  });
}

function parseJson(
  text: string,
  causeLabel: string,
  diagnostics: {
    correlationId?: string;
    operation: string;
    attempt: number;
    response: unknown;
  },
): unknown {
  try {
    return JSON.parse(stripMarkdownFences(text));
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "";
    const position = message.match(/position\s+(\d+)/i)?.[1];
    logOutputFailure({
      ...diagnostics,
      stage: "json_parse",
      parsePosition: position === undefined ? undefined : Number(position),
    });
    throw malformedOutput(causeLabel, "json_parse", diagnostics.operation);
  }
}

function malformedOutput(
  message: string,
  stage: ProviderFailureStage,
  operation: string,
  cause?: unknown,
): ProviderFailure {
  return new ProviderFailure(
    "MALFORMED_OUTPUT",
    message,
    cause === undefined ? undefined : { cause },
    { stage, operation },
  );
}

export function createWorkersAiProvider(
  ai: WorkersAiBinding,
  quota: NeuronQuotaStore,
  options: WorkersAiProviderOptions = {},
): AiProvider {
  const timeoutMs = options.timeoutMs ?? 10_000;
  const clock = options.clock ?? (() => new Date());

  return {
    async generateJson<T>({
      prompt,
      schema,
      timeoutMs: requestTimeoutMs,
      maxTokens: requestMaxTokens,
      operation: requestOperation,
      attempt: requestAttempt,
    }: AiProviderRequest<T>): Promise<T> {
      const request = requestSchema.safeParse({
        prompt,
        timeoutMs: requestTimeoutMs,
        maxTokens: requestMaxTokens,
      });

      if (!request.success) {
        throw new ProviderFailure(
          "INVALID_REQUEST",
          "The AI provider request was invalid.",
          { cause: request.error },
        );
      }

      const operation = requestOperation ?? "unspecified";
      const attempt = requestAttempt ?? 1;

      const effectiveTimeoutMs = request.data.timeoutMs ?? timeoutMs;
      let reserved: number | null;
      try {
        reserved = await quota.reserveNeurons(
          utcDay(clock()),
          REQUEST_NEURON_RESERVATION,
        );
      } catch (cause) {
        throw new ProviderFailure(
          "QUOTA_UNAVAILABLE",
          "The application Neuron quota is unavailable.",
          { cause },
        );
      }
      if (reserved === null) {
        throw new ProviderFailure(
          "QUOTA_EXCEEDED",
          "The application daily Neuron quota is exhausted.",
        );
      }

      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;

      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(
            new ProviderFailure(
              "TIMEOUT",
              "Workers AI did not respond before the timeout.",
            ),
          );
        }, effectiveTimeoutMs);
      });

      let rawResponse: unknown;
      try {
        rawResponse = await Promise.race([
          ai.run(
            WORKERS_AI_MODEL,
            {
              messages: [
                {
                  role: "system",
                  content:
                    "Return only a JSON object that conforms to the requested schema.",
                },
                {
                  role: "user",
                  content: prompt,
                },
              ],
              ...(request.data.maxTokens === undefined
                ? {}
                : { max_tokens: request.data.maxTokens }),
              response_format: {
                type: "json_schema",
                json_schema: z.toJSONSchema(schema, { target: "draft-07" }),
              },
            },
            { signal: controller.signal },
          ),
          timeout,
        ]);
      } catch (cause) {
        console.warn({
          event: "haenko_ai_call_failed",
          correlationId: options.correlationId,
          operation,
          attempt,
          code: cause instanceof ProviderFailure ? cause.code : "PROVIDER_ERROR",
        });
        if (cause instanceof ProviderFailure) {
          throw new ProviderFailure(
            cause.code,
            cause.message,
            { cause },
            { stage: "provider_call", operation },
          );
        }

        throw new ProviderFailure(
          "PROVIDER_ERROR",
          "Workers AI failed to return a response.",
          { cause },
          { stage: "provider_call", operation },
        );
      } finally {
        if (timer !== undefined) {
          clearTimeout(timer);
        }
      }

      const parsedResponse = workersAiResponseSchema.safeParse(rawResponse);
      if (!parsedResponse.success) {
        logOutputFailure({
          correlationId: options.correlationId,
          operation,
          attempt,
          stage: "response_envelope",
          response: rawResponse,
          issues: parsedResponse.error,
        });
        throw malformedOutput(
          "Workers AI returned an unsupported response envelope.",
          "response_envelope",
          operation,
          parsedResponse.error,
        );
      }

      const diagnostics = {
        correlationId: options.correlationId,
        operation,
        attempt,
        response: rawResponse,
      };

      let json: unknown;
      if ("response" in parsedResponse.data) {
        if (typeof parsedResponse.data.response === "string") {
          json = parseJson(
            parsedResponse.data.response,
            "Workers AI response field",
            diagnostics,
          );
        } else {
          json = parsedResponse.data.response;
        }
      } else {
        json = parseJson(
          parsedResponse.data.choices[0].message.content,
          "Workers AI choices content",
          diagnostics,
        );
      }

      const parsedJson = schema.safeParse(json);
      if (!parsedJson.success) {
        logOutputFailure({
          ...diagnostics,
          stage: "output_schema",
          parsedOutput: json,
          issues: parsedJson.error,
        });
        throw malformedOutput(
          "Workers AI returned output that did not match the required schema.",
          "output_schema",
          operation,
          parsedJson.error,
        );
      }

      return parsedJson.data;
    },
  };
}
