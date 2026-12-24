"use client";

import { useState } from "react";
import type { ProfileFactInput } from "@/server/profile/profile-fact";
import { skillStrengthDescription } from "@/server/profile/skill-strength";

const groups = [
  { title: "Frontend", skills: ["JavaScript", "TypeScript", "HTML", "CSS", "React", "Next.js", "Vue", "Angular", "React Native", "Expo"] },
  { title: "Backend and APIs", skills: ["Node.js", "Express", "Prisma", "Python", "FastAPI", "Django", "Java", "Spring", "REST APIs"] },
  { title: "Data", skills: ["PostgreSQL", "SQLite", "MongoDB", "SQL", "Data pipelines"] },
  { title: "Testing and delivery", skills: ["Git", "GitHub Actions", "Docker", "Cypress", "Playwright", "Vitest", "Robot Framework", "CI/CD"] },
  { title: "Cloud and AI", skills: ["AWS", "Azure", "GCP", "AI-assisted development", "AI agents", "Prompt engineering"] },
  { title: "Working practices", practices: [
    ["Independent work", "How do you plan and complete a task independently, and when do you ask for help?"],
    ["Problem solving", "Describe how you investigate an unfamiliar or unclear problem."],
    ["Communication", "How do you share progress, ask questions, and make your work understandable to teammates?"],
    ["Collaboration", "How do you contribute to shared work, reviews, or team decisions?"],
    ["Quality", "What do you do to check that your work is correct and reliable?"],
    ["Learning", "How do you approach learning a new tool or technology?"],
  ] as Array<[string, string]> },
];

type Prompt = { group: string; kind: "skill"; name: string } | { group: string; kind: "practice"; name: string; question: string };
const prompts: Prompt[] = groups.flatMap((group) => [
  ...(group.skills ?? []).map((name): Prompt => ({ group: group.title, kind: "skill", name })),
  ...(group.practices ?? []).map(([name, question]): Prompt => ({ group: group.title, kind: "practice", name, question })),
]);

const sources = [
  ["studies", "Studies"], ["team_projects", "Team projects"],
  ["personal_projects", "Personal projects"], ["work_experience", "Real work experience"],
  ["self_learning", "Self-directed learning"],
] as const;

export function ProfileQuestionnaire({
  onSave,
  onClose,
}: {
  onSave: (fact: ProfileFactInput) => Promise<void>;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [rating, setRating] = useState(5);
  const [selectedSources, setSelectedSources] = useState<string[]>([]);
  const [textFi, setTextFi] = useState("");
  const [textEn, setTextEn] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const prompt = prompts[index];

  function advance(to: number) {
    setIndex(to);
    setRating(5);
    setSelectedSources([]);
    setTextFi("");
    setTextEn("");
  }

  async function saveCurrent() {
    if (!prompt) return;
    setSaving(true);
    setError(null);
    try {
      const skill = prompt.kind === "skill";
      const experienceType = selectedSources.includes("work_experience") ? "paid_other"
        : selectedSources.includes("team_projects") ? "team_project"
        : selectedSources.includes("personal_projects") ? "personal_project"
        : selectedSources.includes("studies") ? "studies" : null;
      const skillLevel = selectedSources.includes("work_experience") ? "professional"
        : selectedSources.includes("team_projects") || selectedSources.includes("personal_projects") ? "project"
        : selectedSources.includes("studies") ? "coursework" : "exposure";
      await onSave({
        category: skill ? "skills" : "working_practices",
        textFi: skill ? prompt.name : textFi.trim(),
        textEn: skill ? prompt.name : textEn.trim(),
        approval: "draft",
        skillLevel: skill ? skillLevel : null,
        experienceType: skill ? experienceType : null,
        ownership: null,
        structuredMetadata: skill
          ? { skillName: prompt.name, skillStrength: rating, experienceSources: selectedSources }
          : { questionnairePrompt: prompt.name },
      });
      advance(index + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this draft.");
    } finally {
      setSaving(false);
    }
  }

  if (!prompt) {
    return <section className="profile-category"><h2>Questionnaire complete</h2><p>Your answers were saved as drafts for review.</p><button type="button" onClick={onClose}>Close</button></section>;
  }

  const groupEnd = prompts.findIndex((item, itemIndex) => itemIndex > index && item.group !== prompt.group);
  const nextGroupIndex = groupEnd < 0 ? prompts.length : groupEnd;
  const progress = Math.round(((index + 1) / prompts.length) * 100);

  return (
    <section className="profile-category profile-questionnaire" aria-live="polite">
      <div className="questionnaire-heading"><h2>{prompt.group}</h2><span>{index + 1} of {prompts.length}</span></div>
      <progress value={progress} max="100" aria-label="Questionnaire progress" />
      {prompt.kind === "skill" ? (
        <>
          <h3>How strong do you feel in {prompt.name}?</h3>
          <label>
            <span className="skill-strength-value">Strength: {rating}/10 · {skillStrengthDescription(rating)}</span>
            <input type="range" min="1" max="10" value={rating} aria-valuetext={skillStrengthDescription(rating)} onChange={(event) => setRating(Number(event.target.value))} />
          </label>
          <fieldset className="profile-source-options"><legend>Where does your experience come from?</legend>
            {sources.map(([value, label]) => <label className="profile-checkbox" key={value}><input type="checkbox" checked={selectedSources.includes(value)} onChange={(event) => setSelectedSources(event.target.checked ? [...selectedSources, value] : selectedSources.filter((source) => source !== value))} />{label}</label>)}
          </fieldset>
        </>
      ) : (
        <>
          <h3>{prompt.question}</h3>
          <label>Your example (Finnish)<textarea value={textFi} onChange={(event) => setTextFi(event.target.value)} /></label>
          <label>Your example (English)<textarea value={textEn} onChange={(event) => setTextEn(event.target.value)} /></label>
        </>
      )}
      <div className="questionnaire-actions">
        <button type="button" disabled={saving || (prompt.kind === "skill" && selectedSources.length === 0) || (prompt.kind === "practice" && (!textFi.trim() || !textEn.trim()))} onClick={() => void saveCurrent()}>{saving ? "Saving…" : "Save draft and continue"}</button>
        <button type="button" disabled={saving} onClick={() => advance(index + 1)}>Skip this</button>
        <button type="button" disabled={saving} onClick={() => advance(nextGroupIndex)}>Skip this group</button>
        <button type="button" disabled={saving} onClick={onClose}>Exit</button>
      </div>
      {error ? <p className="error-message" role="alert">{error}</p> : null}
    </section>
  );
}
