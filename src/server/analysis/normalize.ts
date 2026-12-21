import "server-only";

import { z } from "zod";

import { analysisInputSchema } from "./types";

const EMAIL_REGEX = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE_REGEX = /\+?\d[\d\s().-]{6,}\d/g;
const URL_REGEX = /https?:\/\/\S+/g;

interface NormalizedAd {
  text: string;
  lines: string[];
  lineCount: number;
  redacted: boolean;
  multiAdLikely: boolean;
}

export type { NormalizedAd };

export function normalizeAd(adText: unknown): NormalizedAd {
  const parsed = analysisInputSchema.safeParse({ adText });
  if (!parsed.success) {
    throw new z.ZodError(parsed.error.issues);
  }

  let text = parsed.data.adText;

  // Normalize line endings and remove control/invisible characters while
  // preserving line boundaries and meaningful whitespace.
  text = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  text = text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufeff]/g, "");

  // Collapse runs of 3+ blank lines into a single blank line to tame noisy
  // paste artefacts without destroying paragraph structure.
  text = text.replace(/\n{3,}/g, "\n\n");

  const lines = text.split("\n");
  const trimmedLines = lines.map((line) => line.trimEnd());

  // Best-effort contact redaction: emails, phone-like strings, URLs.
  let redacted = false;
  const redactedLines = trimmedLines.map((line) => {
    let newLine = line;
    const before = newLine;
    newLine = newLine.replace(EMAIL_REGEX, "[email redacted]");
    newLine = newLine.replace(URL_REGEX, "[url redacted]");
    newLine = newLine.replace(PHONE_REGEX, "[phone redacted]");
    if (newLine !== before) {
      redacted = true;
    }
    return newLine;
  });

  const normalizedText = redactedLines.join("\n");

  // Detect likely multiple ads: repeated "location"/"requirements" headers or
  // distinct company-name blocks separated by blank lines.
  const multiAdLikely = detectMultipleAds(redactedLines);

  return {
    text: normalizedText,
    lines: redactedLines,
    lineCount: redactedLines.length,
    redacted,
    multiAdLikely,
  };
}

function detectMultipleAds(lines: string[]): boolean {
  const prefixedSections = lines.filter((line) =>
    /^(requirement|requirements|required|nice.to.have|toivottavat|vaatimukset|paikka|location|työpaikka)\s*[:]?\s*$/i.test(line.trim()),
  );
  if (prefixedSections.length >= 3) {
    return true;
  }

  const prefixedWithContent = lines.filter((line) =>
    /^(required|requirements|location|paikka|työpaikka)\s*[:]/i.test(line.trim()),
  );
  if (prefixedWithContent.length >= 2) {
    return true;
  }

  const companySignals = lines.filter((line) =>
    /(haemme|etsimme|we are hiring|we're looking|opening|position)\b/i.test(line),
  );
  return companySignals.length >= 2;
}

export function getLine(lines: string[], lineNumber: number): string | null {
  if (lineNumber < 1 || lineNumber > lines.length) {
    return null;
  }
  return lines[lineNumber - 1] ?? null;
}

export function validateAgainstInput(
  normalized: NormalizedAd,
): { valid: boolean; reason?: string } {
  if (normalized.text.trim().length === 0) {
    return { valid: false, reason: "The advertisement text is empty." };
  }

  const nonBlankLines = normalized.lines.filter((line) => line.length > 0);
  if (nonBlankLines.length === 0) {
    return { valid: false, reason: "The advertisement contains no readable text." };
  }

  const cookieish = normalized.lines.filter(
    (line) =>
      /cookie|privacy|eväste|tietosuoja|accept all|hyväksy kaikki/i.test(line),
  );
  if (
    cookieish.length > normalized.lines.length * 0.6 &&
    nonBlankLines.length < 5
  ) {
    return {
      valid: false,
      reason:
        "The paste appears to be dominated by banners or navigation. Please paste the advertisement text itself.",
    };
  }

  return { valid: true };
}
