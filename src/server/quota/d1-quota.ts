import "server-only";

import { z } from "zod";

import { AI_QUOTA_POLICY } from "../ai/quota-policy";

export const DAILY_NEURON_LIMIT = AI_QUOTA_POLICY.dailyLimitNeurons;

const daySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((day) => !Number.isNaN(Date.parse(`${day}T00:00:00Z`)));

const neuronSchema = z.number().int().positive().max(DAILY_NEURON_LIMIT);

interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
}

export interface D1QuotaDatabase {
  prepare(query: string): D1Statement;
}

export interface NeuronQuotaStore {
  reserveNeurons(day: string, neurons: number): Promise<number | null>;
  getUsage(day: string): Promise<number>;
}

export class D1NeuronQuota implements NeuronQuotaStore {
  constructor(private readonly database: D1QuotaDatabase) {}

  async reserveNeurons(day: string, neurons: number): Promise<number | null> {
    const parsedDay = daySchema.safeParse(day);
    const parsedNeurons = neuronSchema.safeParse(neurons);

    if (!parsedDay.success || !parsedNeurons.success) {
      throw new TypeError("Invalid Neuron quota reservation.");
    }

    const result = await this.database
      .prepare(
        `
          INSERT INTO ai_neuron_quota (day, neurons)
          VALUES (?, ?)
          ON CONFLICT(day) DO UPDATE
          SET neurons = ai_neuron_quota.neurons + excluded.neurons
          WHERE ai_neuron_quota.neurons + excluded.neurons <= ?
          RETURNING neurons
        `,
      )
      .bind(parsedDay.data, parsedNeurons.data, DAILY_NEURON_LIMIT)
      .first<{ neurons: number }>();

    return result?.neurons ?? null;
  }

  async getUsage(day: string): Promise<number> {
    const parsedDay = daySchema.safeParse(day);
    if (!parsedDay.success) {
      throw new TypeError("Invalid Neuron quota day.");
    }

    const result = await this.database
      .prepare("SELECT neurons FROM ai_neuron_quota WHERE day = ?")
      .bind(parsedDay.data)
      .first<{ neurons: number }>();

    return result?.neurons ?? 0;
  }
}
