import "server-only";

import { z } from "zod";

import type { Evidence } from "./types";
import { getLine } from "./normalize";
export interface CheckedEvidence {
  evidence: Evidence;
  valid: boolean;
  lineText: string | null;
}

export function checkEvidence(
  evidence: Evidence,
  lines: string[],
): CheckedEvidence {
  const lineText = getLine(lines, evidence.line);
  const valid =
    lineText !== null &&
    lineText.includes(evidence.quote) &&
    evidence.quote.length > 0;

  return {
    evidence,
    valid,
    lineText,
  };
}

export function checkAllEvidence(
  evidenceList: Evidence[],
  lines: string[],
): CheckedEvidence[] {
  return evidenceList.map((evidence) => checkEvidence(evidence, lines));
}

export function requireValidEvidence(
  checked: CheckedEvidence[],
): { allValid: boolean; invalid: CheckedEvidence[] } {
  const invalid = checked.filter((item) => !item.valid);
  return {
    allValid: invalid.length === 0,
    invalid,
  };
}

export function extractQuotesFromText(
  text: string,
  lines: string[],
): Array<{ line: number; quote: string }> {
  const results: Array<{ line: number; quote: string }> = [];
  const words = text.split(/\s+/).filter((word) => word.length > 0);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;

    for (const word of words) {
      if (line.includes(word)) {
        results.push({ line: i + 1, quote: word });
        break;
      }
    }
  }

  return results;
}

export function validateEvidenceSchema(
  unknownEvidence: unknown,
): { valid: boolean; evidence?: Evidence; error?: z.ZodError } {
  const parsed = z
    .object({
      line: z.number().int().positive(),
      quote: z.string().min(1).max(500),
    })
    .safeParse(unknownEvidence);

  if (!parsed.success) {
    return { valid: false, error: parsed.error };
  }

  return { valid: true, evidence: parsed.data };
}
