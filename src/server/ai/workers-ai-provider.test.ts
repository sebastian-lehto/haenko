import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import type { NeuronQuotaStore } from "../quota/d1-quota";
import {
  ProviderFailure,
  WORKERS_AI_MODEL,
} from "./provider";
import {
  createWorkersAiProvider,
  REQUEST_NEURON_RESERVATION,
  type WorkersAiBinding,
} from "./workers-ai-provider";

const outputSchema = z.object({ value: z.string() }).strict();

class FakeWorkersAiBinding implements WorkersAiBinding {
  readonly calls: Array<{
    model: string;
    inputs: Record<string, unknown>;
    options?: { signal?: AbortSignal };
  }> = [];

  constructor(
    private readonly handler: (
      model: string,
      inputs: Record<string, unknown>,
      options?: { signal?: AbortSignal },
    ) => Promise<unknown>,
  ) {}

  run(
    model: string,
    inputs: Record<string, unknown>,
    options?: { signal?: AbortSignal },
  ): Promise<unknown> {
    this.calls.push({ model, inputs, options });
    return this.handler(model, inputs, options);
  }
}

class FakeQuota implements NeuronQuotaStore {
  constructor(private readonly reservation: number | null) {}

  async reserveNeurons(): Promise<number | null> {
    return this.reservation;
  }

  async getUsage(): Promise<number> {
    return this.reservation ?? 0;
  }
}

class CountingQuota implements NeuronQuotaStore {
  readonly reservations: number[] = [];

  async reserveNeurons(_day: string, neurons: number): Promise<number | null> {
    this.reservations.push(neurons);
    return neurons;
  }

  async getUsage(): Promise<number> {
    return this.reservations.reduce((total, neurons) => total + neurons, 0);
  }
}

describe("Workers AI provider", () => {
  it("returns schema-validated JSON through the allowlisted model", async () => {
    const ai = new FakeWorkersAiBinding(async () => ({
      response: JSON.stringify({ value: "ok" }),
    }));
    const provider = createWorkersAiProvider(ai, new FakeQuota(REQUEST_NEURON_RESERVATION));

    await expect(
      provider.generateJson({ prompt: "test", schema: outputSchema }),
    ).resolves.toEqual({ value: "ok" });

    expect(ai.calls).toHaveLength(1);
    expect(ai.calls[0]?.model).toBe(WORKERS_AI_MODEL);
    expect(ai.calls[0]?.inputs.response_format).toMatchObject({
      type: "json_schema",
      json_schema: {
        type: "object",
        properties: { value: { type: "string" } },
        required: ["value"],
      },
    });
  });

  it("rejects malformed or extra output fields", async () => {
    const ai = new FakeWorkersAiBinding(async () => ({
      response: JSON.stringify({ value: "ok", extra: true }),
    }));
    const provider = createWorkersAiProvider(ai, new FakeQuota(REQUEST_NEURON_RESERVATION));

    await expect(
      provider.generateJson({ prompt: "test", schema: outputSchema }),
    ).rejects.toMatchObject<Partial<ProviderFailure>>({
      code: "MALFORMED_OUTPUT",
    });
  });

  it("logs the received type for schema mismatches without logging values", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      const ai = new FakeWorkersAiBinding(async () => ({
        response: { value: 12345 },
      }));
      const provider = createWorkersAiProvider(ai, new FakeQuota(REQUEST_NEURON_RESERVATION));

      await expect(
        provider.generateJson({ prompt: "private ad text", schema: outputSchema }),
      ).rejects.toMatchObject({ stage: "output_schema" });

      const serializedLogs = JSON.stringify(warning.mock.calls);
      expect(serializedLogs).toContain('"receivedType":"number"');
      expect(serializedLogs).not.toContain("12345");
      expect(serializedLogs).not.toContain("private ad text");
    } finally {
      warning.mockRestore();
    }
  });

  it("logs a bounded preview when a schema mismatch is a string", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      const stringArraySchema = z.object({ value: z.array(z.string()) }).strict();
      const modelText = "returned model text";
      const ai = new FakeWorkersAiBinding(async () => ({
        response: { value: modelText },
      }));
      const provider = createWorkersAiProvider(ai, new FakeQuota(REQUEST_NEURON_RESERVATION));

      await expect(
        provider.generateJson({ prompt: "private ad text", schema: stringArraySchema }),
      ).rejects.toMatchObject({ stage: "output_schema" });

      const serializedLogs = JSON.stringify(warning.mock.calls);
      expect(serializedLogs).toContain('"receivedType":"string"');
      expect(serializedLogs).toContain('"receivedPreview":"returned model text"');
      expect(serializedLogs).not.toContain("private ad text");
    } finally {
      warning.mockRestore();
    }
  });

  it("reserves quota before a malformed response", async () => {
    const ai = new FakeWorkersAiBinding(async () => ({
      response: JSON.stringify({ value: "ok", extra: true }),
    }));
    const quota = new CountingQuota();
    const provider = createWorkersAiProvider(ai, quota);

    await expect(
      provider.generateJson({ prompt: "test", schema: outputSchema }),
    ).rejects.toMatchObject<Partial<ProviderFailure>>({
      code: "MALFORMED_OUTPUT",
    });
    expect(quota.reservations).toEqual([REQUEST_NEURON_RESERVATION]);
  });

  it("accepts a structured response object", async () => {
    const ai = new FakeWorkersAiBinding(async () => ({
      response: { value: "ok" },
    }));
    const provider = createWorkersAiProvider(ai, new FakeQuota(REQUEST_NEURON_RESERVATION));

    await expect(
      provider.generateJson({ prompt: "test", schema: outputSchema }),
    ).resolves.toEqual({ value: "ok" });
  });

  it("passes the requested output-token budget to Workers AI", async () => {
    const ai = new FakeWorkersAiBinding(async () => ({
      response: JSON.stringify({ value: "ok" }),
    }));
    const provider = createWorkersAiProvider(ai, new FakeQuota(REQUEST_NEURON_RESERVATION));

    await provider.generateJson({
      prompt: "test",
      schema: outputSchema,
      maxTokens: 1024,
    });

    expect(ai.calls[0]?.inputs.max_tokens).toBe(1024);
  });

  it("accepts response envelope metadata from Workers AI", async () => {
    const ai = new FakeWorkersAiBinding(async () => ({
      response: { value: "ok" },
      usage: { prompt_tokens: 10, completion_tokens: 2 },
    }));
    const provider = createWorkersAiProvider(ai, new FakeQuota(REQUEST_NEURON_RESERVATION));

    await expect(
      provider.generateJson({ prompt: "test", schema: outputSchema }),
    ).resolves.toEqual({ value: "ok" });
  });

  it.each([
    {
      name: "unknown response envelope",
      response: { responseText: "private ad text" },
      stage: "response_envelope",
    },
    {
      name: "invalid JSON text",
      response: { response: '{"value":' },
      stage: "json_parse",
    },
    {
      name: "schema mismatch",
      response: { response: { value: "private ad text", extra: "private" } },
      stage: "output_schema",
    },
  ])("logs a safe diagnostic for $name", async ({ response, stage }) => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      const ai = new FakeWorkersAiBinding(async () => response);
      const provider = createWorkersAiProvider(ai, new FakeQuota(REQUEST_NEURON_RESERVATION), {
        correlationId: "test-ray-id",
      });

      await expect(
        provider.generateJson({
          prompt: "private ad text",
          schema: outputSchema,
          operation: "job_ad_structure",
        }),
      ).rejects.toMatchObject({ stage });

      const serializedLogs = JSON.stringify(warning.mock.calls);
      expect(serializedLogs).toContain(stage);
      expect(serializedLogs).toContain("test-ray-id");
      expect(serializedLogs).not.toContain("private ad text");
    } finally {
      warning.mockRestore();
    }
  });

  it("accepts an OpenAI-compatible response envelope", async () => {
    const ai = new FakeWorkersAiBinding(async () => ({
      id: "chatcmpl-test",
      object: "chat.completion",
      choices: [
        {
          message: {
            role: "assistant",
            content: JSON.stringify({ value: "ok" }),
          },
        },
      ],
    }));
    const provider = createWorkersAiProvider(ai, new FakeQuota(REQUEST_NEURON_RESERVATION));

    await expect(
      provider.generateJson({ prompt: "test", schema: outputSchema }),
    ).resolves.toEqual({ value: "ok" });
  });

  it("returns a typed timeout failure", async () => {
    const ai = new FakeWorkersAiBinding(
      () => new Promise<unknown>(() => undefined),
    );
    const provider = createWorkersAiProvider(ai, new FakeQuota(REQUEST_NEURON_RESERVATION));

    await expect(
      provider.generateJson({
        prompt: "test",
        schema: outputSchema,
        timeoutMs: 5,
      }),
    ).rejects.toMatchObject<Partial<ProviderFailure>>({
      code: "TIMEOUT",
    });
  });

  it("does not call the provider when quota is exhausted", async () => {
    const ai = new FakeWorkersAiBinding(async () => ({
      response: JSON.stringify({ value: "unused" }),
    }));
    const provider = createWorkersAiProvider(ai, new FakeQuota(null));

    await expect(
      provider.generateJson({ prompt: "test", schema: outputSchema }),
    ).rejects.toMatchObject<Partial<ProviderFailure>>({
      code: "QUOTA_EXCEEDED",
    });
    expect(ai.calls).toHaveLength(0);
  });
});
