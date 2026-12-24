"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  SavedApplication,
  SavedApplicationSummary,
} from "@/server/applications/application";

export default function ApplicationsPage() {
  const router = useRouter();
  const [applications, setApplications] = useState<SavedApplicationSummary[]>([]);
  const [active, setActive] = useState<SavedApplication | null>(null);
  const [displayTitle, setDisplayTitle] = useState("");
  const [jobAdUrl, setJobAdUrl] = useState("");
  const [coverLetter, setCoverLetter] = useState("");
  const [coverLetterLanguage, setCoverLetterLanguage] = useState<"fi" | "en" | "">("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadApplications() {
    const response = await fetch("/api/applications");
    if (response.status === 401) {
      router.push("/sign-in");
      return;
    }
    const payload = await response.json() as { applications?: SavedApplicationSummary[]; error?: string };
    if (!response.ok) throw new Error(payload.error ?? "Could not load saved applications.");
    setApplications(payload.applications ?? []);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/applications")
      .then(async (response) => {
        if (response.status === 401) {
          router.push("/sign-in");
          return;
        }
        const payload = await response.json() as { applications?: SavedApplicationSummary[]; error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Could not load saved applications.");
        if (active) setApplications(payload.applications ?? []);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load saved applications.");
      });
    return () => { active = false; };
  }, [router]);

  async function openApplication(id: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/applications/${encodeURIComponent(id)}`);
      const payload = await response.json() as { application?: SavedApplication; error?: string };
      if (!response.ok || !payload.application) throw new Error(payload.error ?? "Could not open this application.");
      setActive(payload.application);
      setDisplayTitle(payload.application.displayTitle);
      setJobAdUrl(payload.application.jobAdUrl ?? "");
      setCoverLetter(payload.application.coverLetter ?? "");
      setCoverLetterLanguage(payload.application.coverLetterLanguage ?? "");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open this application.");
    } finally {
      setBusy(false);
    }
  }

  async function saveEdits() {
    if (!active) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/applications/${encodeURIComponent(active.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayTitle,
          jobAdUrl: jobAdUrl.trim() || null,
          coverLetter: coverLetter || null,
          coverLetterLanguage: coverLetterLanguage || null,
        }),
      });
      const payload = await response.json() as { application?: SavedApplication; error?: string };
      if (!response.ok || !payload.application) throw new Error(payload.error ?? "Could not save application changes.");
      setActive(payload.application);
      setNotice("Application changes saved.");
      await loadApplications();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save application changes.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteApplication(application: SavedApplication) {
    if (!window.confirm(`Permanently delete “${application.displayTitle}” and its saved analysis and letter?`)) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/applications/${encodeURIComponent(application.id)}`, { method: "DELETE" });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not delete application.");
      setActive(null);
      setNotice("Application deleted.");
      await loadApplications();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete application.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="applications-page">
      <h1>Saved applications</h1>
      <p className="text-sm text-muted-foreground">Saved job-ad and analysis snapshots stay here until you delete them.</p>
      {error ? <p className="error-message" role="alert">{error}</p> : null}
      {notice ? <p className="application-notice" role="status">{notice}</p> : null}
      <div className="applications-layout">
        <section className="applications-list" aria-label="Saved application list">
          <h2>Applications ({applications.length})</h2>
          {applications.length === 0 ? <p className="profile-empty">No saved applications yet.</p> : null}
          <ul className="profile-facts">
            {applications.map((application) => (
              <li className="profile-fact application-list-item" key={application.id}>
                <strong>{application.displayTitle}</strong>
                <p>{application.employer ?? "Employer not identified"}{application.jobTitle ? ` · ${application.jobTitle}` : ""}</p>
                <p className="text-xs text-muted-foreground">{new Date(application.createdAt).toLocaleDateString()} · {application.verdict.toUpperCase()} · {application.score}</p>
                <button type="button" disabled={busy} onClick={() => void openApplication(application.id)}>
                  {active?.id === application.id ? "Opened" : "Open application"}
                </button>
              </li>
            ))}
          </ul>
        </section>

        {active ? (
          <section className="application-detail">
            <h2>Application details</h2>
            <div className="profile-form">
              <label>Application title<input value={displayTitle} maxLength={200} onChange={(event) => setDisplayTitle(event.target.value)} /></label>
              <label>Job-ad URL (optional)<input type="url" value={jobAdUrl} onChange={(event) => setJobAdUrl(event.target.value)} placeholder="https://…" /></label>
              {active.coverLetter !== null || coverLetter ? (
                <>
                  <label>Cover-letter language
                    <select value={coverLetterLanguage} onChange={(event) => setCoverLetterLanguage(event.target.value as "fi" | "en" | "")}>
                      <option value="">Not set</option><option value="fi">Finnish</option><option value="en">English</option>
                    </select>
                  </label>
                  <label>Saved cover letter<textarea rows={12} value={coverLetter} onChange={(event) => setCoverLetter(event.target.value)} /></label>
                </>
              ) : <p className="profile-form-hint">No cover letter was saved with this application.</p>}
              <div className="application-actions">
                <button type="button" disabled={busy || !displayTitle.trim()} onClick={() => void saveEdits()}>{busy ? "Saving…" : "Save edits"}</button>
                <button type="button" disabled={busy} onClick={() => void deleteApplication(active)}>Delete application</button>
              </div>
            </div>
            <div className="application-result-summary">
              <h3>{active.analysis.verdict.toUpperCase()} · Score {active.analysis.scoring.score}</h3>
              <p>{active.analysis.extracted.employer ?? "Unknown employer"} · {active.analysis.extracted.title ?? "Unknown title"} · {active.analysis.extracted.location ?? "Location unknown"}</p>
            </div>
            <details className="border rounded p-3">
              <summary className="font-medium">Requirement results</summary>
              <ul className="requirement-list mt-2">
                {active.analysis.scoring.matchedRequirements.map((match, index) => (
                  <li className={`requirement-match ${match.credit === "met" ? "requirement-met" : match.credit === "missing" ? "requirement-missing" : "requirement-partial"}`} key={`${match.requirement.text}:${index}`}>
                    <strong>{match.requirement.text}</strong><span className="requirement-status">{match.credit}</span>
                    <p className="text-xs text-muted-foreground">{match.explanation}</p>
                  </li>
                ))}
              </ul>
            </details>
            <details className="border rounded p-3">
              <summary className="font-medium">ATS keywords</summary>
              <ul className="profile-facts mt-2">
                {active.analysis.atsKeywords.map((item) => <li className="profile-fact" key={item.keyword}><strong>{item.keyword} · {item.classification}</strong><p>{item.evidence}</p></li>)}
              </ul>
            </details>
            <details className="border rounded p-3">
              <summary className="font-medium">Saved job advertisement</summary>
              {active.jobAdUrl ? <p><a href={active.jobAdUrl} target="_blank" rel="noreferrer">Open original job ad</a></p> : null}
              <pre className="application-ad-text">{active.advertisementText}</pre>
            </details>
            <p className="text-xs text-muted-foreground">Analysis saved {new Date(active.createdAt).toLocaleString()}. The stored analysis remains the original snapshot when you edit the title, URL, or letter.</p>
          </section>
        ) : null}
      </div>
    </main>
  );
}
