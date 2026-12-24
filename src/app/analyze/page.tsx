"use client";

import { useCallback, useEffect, useState } from "react";

type Verdict = "apply" | "maybe" | "skip";

function requirementStatusClass(credit: string): string {
  if (credit === "met") return "requirement-met";
  if (credit === "partial") return "requirement-partial";
  return "requirement-missing";
}

interface AnalysisResult {
  extracted: {
    employer: string | null;
    title: string | null;
    location: string | null;
    arrangement: string;
    seniority: string;
    roleType: string;
    mustHave: Array<{ text: string; category: string; evidence: { line: number; quote: string } }>;
    niceToHave: Array<{ text: string; category: string; evidence: { line: number; quote: string } }>;
    technologies: string[];
    languages: string[];
    applicationLanguage: string;
    redFlags: string[];
  };
  gates: Array<{
    type: string;
    enabled: boolean;
    mode: string;
    outcome: string;
    evidence: { line: number; quote: string } | null;
    detail: string;
  }>;
  scoring: {
    mustHaveCoverage: number;
    niceToHaveCoverage: number;
    score: number;
    matchedRequirements: Array<{
      requirement: { text: string; category: string; evidence: { line: number; quote: string } };
      credit: string;
      profileFactId: string | null;
      explanation: string;
    }>;
  };
  verdict: Verdict;
  atsKeywords: Array<{
    keyword: string;
    canonical: string;
    classification: "supported" | "partial" | "unsupported" | "ambiguous";
    profileFactId: string | null;
    evidence: string;
  }>;
}

export default function AnalyzePage() {
  const [adText, setAdText] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [version, setVersion] = useState<string | null>(null);

  const [letterResult, setLetterResult] = useState<{
    letter: string;
    language: "fi" | "en";
    claims: Array<{
      claim: string;
      supported: boolean;
      profileFactId: string | null;
      issue?: string;
    }>;
    needsChoice: boolean;
  } | null>(null);
  const [letterDraft, setLetterDraft] = useState("");
  const [letterError, setLetterError] = useState<string | null>(null);
  const [letterLoading, setLetterLoading] = useState(false);
  const [motivation, setMotivation] = useState("");
  const [letterLanguage, setLetterLanguage] = useState<"fi" | "en" | "ask">("ask");
  const [saveApplicationOpen, setSaveApplicationOpen] = useState(false);
  const [saveApplicationUrl, setSaveApplicationUrl] = useState("");
  const [saveApplicationLoading, setSaveApplicationLoading] = useState(false);
  const [saveApplicationError, setSaveApplicationError] = useState<string | null>(null);
  const [saveApplicationNotice, setSaveApplicationNotice] = useState<string | null>(null);

  const maxChars = 30_000;

  useEffect(() => {
    fetch("/api/health")
      .then((response) => response.json() as Promise<{ version?: string }>)
      .then((payload) => {
        if (payload.version) {
          setVersion(payload.version);
        }
      })
      .catch(() => {
        // Version is non-critical; ignore failures on load.
      });
  }, []);

  const handleSubmit = useCallback(async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setResult(null);
    setLetterResult(null);
    setLetterDraft("");
    setSaveApplicationNotice(null);
    setLoading(true);

    try {
      const response = await fetch("/api/analyses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adText }),
      });

      const payload = (await response.json()) as {
        result?: AnalysisResult;
        error?: string;
        diagnostic?: {
          correlationId: string;
          code: string;
          stage?: string;
          operation?: string;
        };
        version?: string;
      };

      if (payload.version) {
        setVersion(payload.version);
      }

      if (!response.ok) {
        const diagnostic = payload.diagnostic;
        const detail = diagnostic
          ? ` [${diagnostic.operation ?? diagnostic.code}${diagnostic.stage ? `/${diagnostic.stage}` : ""}; ${diagnostic.correlationId}]`
          : "";
        setError(`${payload.error || "Analysis failed."}${detail}`);
        return;
      }

      setError(null);
      setResult(payload.result ?? null);
    } catch {
      setError("Analysis failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [adText]);

  const handleGenerateLetter = useCallback(async () => {
    if (!result) return;
    setLetterError(null);
    setLetterLoading(true);

    try {
      const response = await fetch("/api/cover-letter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          analysis: result,
          motivation: motivation.trim() || undefined,
          language: letterLanguage === "ask" ? undefined : letterLanguage,
        }),
      });

      if (!response.ok) {
        const payload = (await response.json()) as {
          error?: string;
          diagnostic?: {
            correlationId: string;
            code: string;
            stage?: string;
            operation?: string;
          };
          version?: string;
        };
        if (payload.version) {
          setVersion(payload.version);
        }
        const diagnostic = payload.diagnostic;
        const detail = diagnostic
          ? ` [${diagnostic.operation ?? diagnostic.code}${diagnostic.stage ? `/${diagnostic.stage}` : ""}; ${diagnostic.correlationId}]`
          : "";
        setLetterError(`${payload.error ?? "Letter generation failed."}${detail}`);
        return;
      }

      const payload = (await response.json()) as { result: {
        letter: string;
        language: "fi" | "en";
        claims: Array<{ claim: string; supported: boolean; profileFactId: string | null; issue?: string }>;
        needsChoice: boolean;
      }; version?: string };
      if (payload.version) {
        setVersion(payload.version);
      }
      setLetterResult(payload.result);
      setLetterDraft(payload.result.letter);
    } catch {
      setLetterError("Letter generation failed. Please try again.");
    } finally {
      setLetterLoading(false);
    }
  }, [result, motivation, letterLanguage]);

  const handleSaveApplication = useCallback(async () => {
    if (!result) return;
    setSaveApplicationLoading(true);
    setSaveApplicationError(null);
    try {
      const response = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayTitle: result.extracted.title?.trim() || result.extracted.employer?.trim() || "Saved application",
          jobAdUrl: saveApplicationUrl.trim() || null,
          advertisementText: adText,
          analysis: result,
          coverLetter: letterResult && letterDraft.trim() ? letterDraft : null,
          coverLetterLanguage: letterResult && letterDraft.trim() ? letterResult.language : null,
        }),
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not save this application.");
      setSaveApplicationOpen(false);
      setSaveApplicationUrl("");
      setSaveApplicationNotice("Application saved. You can reopen it from Saved applications.");
    } catch (cause) {
      setSaveApplicationError(cause instanceof Error ? cause.message : "Could not save this application.");
    } finally {
      setSaveApplicationLoading(false);
    }
  }, [adText, letterDraft, letterResult, result, saveApplicationUrl]);

  const verdictColor = (verdict: Verdict) => {
    switch (verdict) {
      case "apply": return "text-green-700 dark:text-green-400";
      case "maybe": return "text-amber-700 dark:text-amber-400";
      case "skip": return "text-red-700 dark:text-red-400";
    }
  };

  return (
    <main className="max-w-3xl mx-auto p-4 space-y-6">
      <h1 className="text-2xl font-semibold">Evaluate job advertisement</h1>
      {version && (
        <p className="text-xs text-muted-foreground">
          Build: {version}
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        Paste a job advertisement you copied from an external site. The text is
        not stored permanently.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="flex flex-col space-y-1">
          <span className="text-sm font-medium">Advertisement text</span>
          <textarea
            className="border rounded p-2 w-full font-mono text-sm"
            value={adText}
            onChange={(event) => setAdText(event.target.value)}
            rows={14}
            placeholder="Paste the job advertisement here..."
          />
          <p className="text-xs text-muted-foreground">
            {adText.length}/{maxChars} characters
          </p>
        </label>

        <button
          type="submit"
          disabled={loading || adText.trim().length === 0}
          className="btn-primary disabled:opacity-50"
        >
          {loading ? "Analyzing…" : "Evaluate advertisement"}
        </button>
      </form>

      {error && (
        <div className="rounded bg-red-50 p-3 text-red-700 text-sm" role="alert">
          {error}
        </div>
      )}

      {result && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Result</h2>

          <div className="flex items-center gap-2">
            <span className={`font-semibold ${verdictColor(result.verdict)}`}>
              {result.verdict.toUpperCase()}
            </span>
            <span className="text-sm text-muted-foreground">
              Score: {result.scoring.score}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Employer
              </p>
              <p>{result.extracted.employer ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Title
              </p>
              <p>{result.extracted.title ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Location
              </p>
              <p>{result.extracted.location ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Arrangement
              </p>
              <p>{result.extracted.arrangement}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Seniority
              </p>
              <p>{result.extracted.seniority}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Role type
              </p>
              <p>{result.extracted.roleType}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Application language
              </p>
              <p>{result.extracted.applicationLanguage}</p>
            </div>
            <div className="md:col-span-2">
              <p className="text-xs font-medium text-muted-foreground">
                Technologies
              </p>
              <p className="text-sm">
                {result.extracted.technologies.length > 0
                  ? result.extracted.technologies.join(", ")
                  : "—"}
              </p>
            </div>
            <div className="md:col-span-2">
              <p className="text-xs font-medium text-muted-foreground">
                Languages
              </p>
              <p className="text-sm">
                {result.extracted.languages.length > 0
                  ? result.extracted.languages.join(", ")
                  : "—"}
              </p>
            </div>
            <div className="md:col-span-2">
              <p className="text-xs font-medium text-muted-foreground">
                Red flags
              </p>
              <p className="text-sm">
                {result.extracted.redFlags.length > 0
                  ? result.extracted.redFlags.join(", ")
                  : "—"}
              </p>
            </div>
          </div>

          <details className="border rounded p-3">
            <summary className="font-medium">Eligibility gates</summary>
            <ul className="mt-2 space-y-2 text-sm">
              {result.gates.map((gate) => (
                <li key={gate.type}>
                  <span className="font-medium">{gate.type}</span>{" "}
                  <span className={`text-xs ${verdictColor(gate.outcome as Verdict)}`}>
                    [{gate.outcome}]
                  </span>
                  <p className="text-xs text-muted-foreground">{gate.detail}</p>
                </li>
              ))}
            </ul>
          </details>

          <details className="border rounded p-3">
            <summary className="font-medium">All extracted requirements</summary>
            <div className="mt-2 space-y-2 text-sm">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Must have
                </p>
                <ul className="space-y-1">
                  {result.extracted.mustHave.map((req, index) => (
                    <li key={index} className="text-xs">
                      {req.text} <span className="text-muted-foreground">(line {req.evidence.line}: &quot;{req.evidence.quote}&quot;)</span>
                    </li>
                  ))}
                  {result.extracted.mustHave.length === 0 && (
                    <p className="text-xs text-muted-foreground">None</p>
                  )}
                </ul>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Nice to have
                </p>
                <ul className="space-y-1">
                  {result.extracted.niceToHave.map((req, index) => (
                    <li key={index} className="text-xs">
                      {req.text} <span className="text-muted-foreground">(line {req.evidence.line}: &quot;{req.evidence.quote}&quot;)</span>
                    </li>
                  ))}
                  {result.extracted.niceToHave.length === 0 && (
                    <p className="text-xs text-muted-foreground">None</p>
                  )}
                </ul>
              </div>
            </div>
          </details>

          <details className="border rounded p-3">
            <summary className="font-medium">Matched requirements</summary>
            <ul className="requirement-list mt-2 text-sm">
              {result.scoring.matchedRequirements.map((match) => (
                <li
                  className={`requirement-match ${requirementStatusClass(match.credit)}`}
                  key={match.requirement.text}
                >
                  <span className="font-medium">{match.requirement.text}</span>{" "}
                  <span className="text-xs text-muted-foreground">
                    ({match.requirement.category})
                  </span>
                  <span className="requirement-status">{match.credit}</span>
                  <p className="text-xs text-muted-foreground">
                    {match.explanation}
                  </p>
                </li>
              ))}
            </ul>
          </details>

          {result.verdict !== "skip" && (
            <details className="border rounded p-3">
              <summary className="font-medium">ATS keyword recommendations</summary>
              <ul className="mt-2 space-y-2 text-sm">
                {result.atsKeywords.map((keyword) => (
                  <li key={keyword.keyword}>
                    <span className="font-medium">{keyword.keyword}</span>{" "}
                    <span className={`text-xs ${verdictColor(keyword.classification as Verdict)}`}>
                      [{keyword.classification}]
                    </span>
                    <p className="text-xs text-muted-foreground">{keyword.evidence}</p>
                  </li>
                ))}
              </ul>
            </details>
          )}

          {result.verdict !== "skip" && (
            <section className="space-y-3">
              <h3 className="text-sm font-medium">Optional cover letter</h3>
              <p className="text-xs text-muted-foreground">
                Generated only when you explicitly request it. Editable and not
                stored permanently.
              </p>

              <label className="flex flex-col space-y-1">
                <span className="text-xs font-medium">Language</span>
                <select
                  value={letterLanguage}
                  onChange={(event) =>
                    setLetterLanguage(event.target.value as "fi" | "en" | "ask")
                  }
                  className="border rounded p-1 text-xs w-auto max-w-xs"
                >
                  <option value="ask">Detect from advertisement</option>
                  <option value="fi">Finnish</option>
                  <option value="en">English</option>
                </select>
              </label>

              <label className="flex flex-col space-y-1">
                <span className="text-xs font-medium">Why this role interests you (optional)</span>
                <textarea
                  className="border rounded p-2 w-full font-mono text-sm"
                  value={motivation}
                  onChange={(event) => setMotivation(event.target.value)}
                  rows={3}
                  placeholder="Optional note about your motivation..."
                />
              </label>

              {(result.extracted.applicationLanguage === "unclear" ||
                result.extracted.applicationLanguage === "mixed") &&
                letterLanguage === "ask" && (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  Could not detect the advertisement language. Please choose Finnish or English.
                </p>
              )}

              <button
                type="button"
                disabled={
                  letterLoading ||
                  ((result.extracted.applicationLanguage === "unclear" ||
                    result.extracted.applicationLanguage === "mixed") &&
                    letterLanguage === "ask")
                }
                onClick={handleGenerateLetter}
                className="btn-primary disabled:opacity-50 text-xs"
              >
                {letterLoading ? "Generating…" : "Generate cover letter"}
              </button>

              {letterError && (
                <div className="rounded bg-red-50 p-2 text-red-700 text-xs" role="alert">
                  {letterError}
                </div>
              )}

              {letterResult && (
                <div className="border rounded p-3 space-y-2">
                  <div className="flex justify-between items-start">
                    <span className="text-xs font-medium text-muted-foreground">
                      Draft ({letterResult.language})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(letterDraft);
                      }}
                      className="text-xs text-primary underline"
                    >
                      Copy
                    </button>
                  </div>
                  <textarea
                    className="border rounded p-2 w-full font-mono text-sm"
                    value={letterDraft}
                    onChange={(event) => setLetterDraft(event.target.value)}
                    rows={10}
                  />
                  {letterResult.claims.length > 0 && (
                    <div className="text-xs text-muted-foreground">
                      <p className="font-medium">Claim check:</p>
                      <ul className="space-y-1 list-disc list-inside">
                        {letterResult.claims.map((claim, index) => (
                          <li key={index}>
                            {claim.supported ? "✓" : "⚠️"} {claim.claim}
                            {claim.issue && (
                              <span className="text-red-600"> — {claim.issue}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
          <section className="save-application-panel">
            <h3 className="text-sm font-medium">Keep this result</h3>
            <p className="text-xs text-muted-foreground">Save the pasted ad, analysis, ATS recommendations, and current letter draft together.</p>
            <button type="button" className="btn-primary text-xs" onClick={() => { setSaveApplicationError(null); setSaveApplicationOpen(true); }}>Save as application</button>
            {saveApplicationNotice ? <p className="application-notice" role="status">{saveApplicationNotice} <a href="/applications">Open saved applications</a></p> : null}
            {saveApplicationOpen ? (
              <div className="application-save-dialog" role="dialog" aria-modal="true" aria-labelledby="save-application-title">
                <h3 id="save-application-title">Save application</h3>
                <p>Keep this analysis and any current cover letter with an optional link to the original job ad.</p>
                <label>Job-ad URL (optional)<input type="url" value={saveApplicationUrl} onChange={(event) => setSaveApplicationUrl(event.target.value)} placeholder="https://…" /></label>
                {saveApplicationError ? <p className="error-message" role="alert">{saveApplicationError}</p> : null}
                <div className="application-actions">
                  <button type="button" disabled={saveApplicationLoading} onClick={() => void handleSaveApplication()}>{saveApplicationLoading ? "Saving…" : "Save application"}</button>
                  <button type="button" disabled={saveApplicationLoading} onClick={() => setSaveApplicationOpen(false)}>Cancel</button>
                </div>
              </div>
            ) : null}
          </section>
        </section>
      )}
    </main>
  );
}
