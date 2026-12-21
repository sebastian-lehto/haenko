import "server-only";

import { z } from "zod";

import type { NeuronQuotaStore } from "../quota/d1-quota";
import { DAILY_NEURON_LIMIT } from "../quota/d1-quota";
import {
  type AiProvider,
  type AiProviderRequest,
  ProviderFailure,
  WORKERS_AI_MODEL,
} from "./provider";

export const REQUEST_NEURON_RESERVATION = 305;

const requestSchema = z
  .object({
    prompt: z.string().min(1).max(30_000),
    timeoutMs: z.number().int().positive().max(30_000).optional(),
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
    .strict(),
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
}

function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function stripMarkdownFences(text: string): string {
  return text.replace(/^```(?:json)?\s*/, "").replace(/```\s*$/, "").trim();
}

function parseJson(text: string, causeLabel: string): unknown {
  try {
    return JSON.parse(stripMarkdownFences(text));
  } catch (cause) {
    throw malformedOutput(
      new Error(`${causeLabel}: ${cause instanceof Error ? cause.message : String(cause)}`),
      text,
    );
  }
}

function serializeRawResponse(rawResponse: unknown): string | undefined {
  if (rawResponse === undefined) return undefined;
  if (typeof rawResponse === "string") return rawResponse;
  try {
    return JSON.stringify(rawResponse);
  } catch {
    return String(rawResponse);
  }
}

function malformedOutput(
  cause?: unknown,
  rawResponse?: unknown,
): ProviderFailure {
  const raw = serializeRawResponse(rawResponse);
  const detail = raw === undefined ? "" : ` Raw response: ${raw}`;
  console.log(
    `[haenko:ai] Workers AI malformed output. Cause: ${cause instanceof Error ? cause.message : String(cause)}${detail}`,
  );
  const failure = new ProviderFailure(
    "MALFORMED_OUTPUT",
    `Workers AI returned output that did not match the required schema.${detail}`,
    cause === undefined ? undefined : { cause },
  );
  failure.rawResponse = raw;
  return failure;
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
    }: AiProviderRequest<T>): Promise<T> {
      const request = requestSchema.safeParse({
        prompt,
        timeoutMs: requestTimeoutMs,
      });

      if (!request.success) {
        throw new ProviderFailure(
          "INVALID_REQUEST",
          "The AI provider request was invalid.",
          { cause: request.error },
        );
      }

      const effectiveTimeoutMs = request.data.timeoutMs ?? timeoutMs;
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
              response_format: { type: "json_object" },
            },
            { signal: controller.signal },
          ),
          timeout,
        ]);
      } catch (cause) {
        if (cause instanceof ProviderFailure) {
          throw cause;
        }

        throw new ProviderFailure(
          "PROVIDER_ERROR",
          "Workers AI failed to return a response.",
          { cause },
        );
      } finally {
        if (timer !== undefined) {
          clearTimeout(timer);
        }
      }

      const parsedResponse = workersAiResponseSchema.safeParse(rawResponse);
      if (!parsedResponse.success) {
        console.log(
          `[haenko:ai] Workers AI response format mismatch. Raw response: ${JSON.stringify(rawResponse)}. Schema errors: ${JSON.stringify(parsedResponse.error.issues)}`,
        );
        throw malformedOutput(parsedResponse.error, rawResponse);
      }

      let json: unknown;
      if ("response" in parsedResponse.data) {
        if (typeof parsedResponse.data.response === "string") {
          json = parseJson(
            parsedResponse.data.response,
            "Workers AI response field",
          );
        } else {
          json = parsedResponse.data.response;
        }
      } else {
        json = parseJson(
          parsedResponse.data.choices[0].message.content,
          "Workers AI choices content",
        );
      }

      const parsedJson = schema.safeParse(json);
      if (!parsedJson.success) {
        console.log(
          `[haenko:ai] Workers AI schema mismatch. Prompt: ${JSON.stringify(prompt).slice(0, 500)}. Raw response: ${JSON.stringify(rawResponse)}. Parsed JSON: ${JSON.stringify(json)}. Schema errors: ${JSON.stringify(parsedJson.error.issues)}`,
        );
        throw malformedOutput(parsedJson.error, json);
      }

      // Only consume D1 quota after a successful extraction, so the app's
      // counter stays aligned with Cloudflare's dashboard (which only counts
      // successful invocations). Failed schema-mismatched requests do not
      // increment the internal quota.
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
        console.log(
          `[haenko:ai] QUOTA_EXCEEDED: daily Neuron limit (${DAILY_NEURON_LIMIT}) reached for ${utcDay(clock())}`,
        );
        throw new ProviderFailure(
          "QUOTA_EXCEEDED",
          "The application daily Neuron quota is exhausted.",
        );
      }

      return parsedJson.data;
    },
  };
}
