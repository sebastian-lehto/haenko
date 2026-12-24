"use client";

import { useMemo, useState } from "react";
import type { ProfileFactInput } from "@/server/profile/profile-fact";
import { skillStrengthDescription } from "@/server/profile/skill-strength";
import type { JobFamilyQuestionnaireDefinition } from "./questionnaire-definitions";
import { softwareDevelopmentQuestionnaire } from "./questionnaire-definitions";

const sources = [
  ["studies", "Studies"],
  ["team_projects", "Team projects"],
  ["personal_projects", "Personal projects"],
  ["work_experience", "Real work experience"],
  ["self_learning", "Self-directed learning"],
] as const;

type Step =
  | { kind: "skills"; id: string; title: string; description: string; skills: string[] }
  | { kind: "practice"; id: string; title: string; question: string };

function makeSteps(definition: JobFamilyQuestionnaireDefinition, existingSkills: string[]): Step[] {
  const configuredSkills = new Set(definition.skillGroups.flatMap((group) => group.skills.map((skill) => skill.toLocaleLowerCase())));
  const additionalSkills = [...new Map(existingSkills
    .map((skill) => skill.trim())
    .filter((skill) => skill && !configuredSkills.has(skill.toLocaleLowerCase()))
    .map((skill) => [skill.toLocaleLowerCase(), skill] as const)).values()];
  return [
    ...definition.skillGroups.map((group): Step => ({ kind: "skills", ...group })),
    ...(additionalSkills.length > 0 ? [{
      kind: "skills" as const,
      id: "other-profile-skills",
      title: "Other skills already in your profile",
      description: "Review these existing skill facts. Leave duplicates unselected; selected items are saved as new drafts for review.",
      skills: additionalSkills,
    }] : []),
    ...definition.practicePrompts.map((prompt): Step => ({ kind: "practice", ...prompt })),
  ];
}

function experienceTypeFor(sourcesForSkill: string[]): ProfileFactInput["experienceType"] {
  if (sourcesForSkill.includes("work_experience")) return "paid_other";
  if (sourcesForSkill.includes("team_projects")) return "team_project";
  if (sourcesForSkill.includes("personal_projects")) return "personal_project";
  if (sourcesForSkill.includes("studies")) return "studies";
  return null;
}

function skillLevelFor(sourcesForSkill: string[]): ProfileFactInput["skillLevel"] {
  if (sourcesForSkill.includes("work_experience")) return "professional";
  if (sourcesForSkill.includes("team_projects") || sourcesForSkill.includes("personal_projects")) return "project";
  if (sourcesForSkill.includes("studies")) return "coursework";
  return "exposure";
}

export function ProfileQuestionnaire({
  onSave,
  onClose,
  definition = softwareDevelopmentQuestionnaire,
  existingSkills = [],
}: {
  onSave: (fact: ProfileFactInput) => Promise<void>;
  onClose: () => void;
  definition?: JobFamilyQuestionnaireDefinition;
  existingSkills?: string[];
}) {
  const steps = useMemo(() => makeSteps(definition, existingSkills), [definition, existingSkills]);
  const currentProfileSkills = useMemo(() => new Set(existingSkills.map((skill) => skill.toLocaleLowerCase())), [existingSkills]);
  const [index, setIndex] = useState(0);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [selectedSources, setSelectedSources] = useState<string[]>([]);
  const [savedSkills, setSavedSkills] = useState<string[]>([]);
  const [textFi, setTextFi] = useState("");
  const [textEn, setTextEn] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const step = steps[index];

  function advance(to: number) {
    setIndex(to);
    setSelectedSkills([]);
    setRatings({});
    setSelectedSources([]);
    setSavedSkills([]);
    setTextFi("");
    setTextEn("");
    setError(null);
  }

  async function saveCurrent() {
    if (!step) return;
    setSaving(true);
    setError(null);
    try {
      if (step.kind === "skills") {
        const remaining = selectedSkills.filter((skill) => !savedSkills.includes(skill));
        if (remaining.length === 0) {
          advance(index + 1);
          return;
        }
        for (const skillName of remaining) {
          const fact: ProfileFactInput = {
            category: "skills",
            textFi: skillName,
            textEn: skillName,
            approval: "draft",
            skillLevel: skillLevelFor(selectedSources),
            experienceType: experienceTypeFor(selectedSources),
            ownership: null,
            structuredMetadata: {
              skillName,
              skillStrength: ratings[skillName] ?? 5,
              experienceSources: selectedSources,
              questionnaireJobFamily: definition.id,
            },
          };
          await onSave(fact);
          setSavedSkills((current) => [...current, skillName]);
        }
        advance(index + 1);
      } else {
        await onSave({
          category: "working_practices",
          textFi: textFi.trim(),
          textEn: textEn.trim(),
          approval: "draft",
          skillLevel: null,
          experienceType: null,
          ownership: null,
          structuredMetadata: {
            questionnairePrompt: step.title,
            questionnaireJobFamily: definition.id,
          },
        });
        advance(index + 1);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this draft.");
    } finally {
      setSaving(false);
    }
  }

  if (!step) {
    return (
      <section className="profile-category">
        <h2>Questionnaire complete</h2>
        <p>Your answers were saved as drafts for review.</p>
        <button type="button" onClick={onClose}>Close</button>
      </section>
    );
  }

  const nextGroupIndex = index + 1;
  const progress = Math.round(((index + 1) / steps.length) * 100);
  const canSave = step.kind === "skills"
    ? selectedSkills.length > 0 && selectedSources.length > 0
    : Boolean(textFi.trim() && textEn.trim());

  return (
    <section className="profile-category profile-questionnaire" aria-live="polite">
      <div className="questionnaire-heading">
        <div>
          <h2>{step.title}</h2>
          <span>{definition.label}</span>
        </div>
        <span>{index + 1} of {steps.length}</span>
      </div>
      <progress value={progress} max="100" aria-label="Questionnaire progress" />
      {step.kind === "skills" ? (
        <>
          <p className="questionnaire-description">{step.description}</p>
          <fieldset className="questionnaire-skill-group">
            <legend>Choose all that apply and rate each one</legend>
            {step.skills.map((skill) => {
              const checked = selectedSkills.includes(skill);
              const rating = ratings[skill] ?? 5;
              const alreadySaved = savedSkills.includes(skill);
              return (
                <div className="questionnaire-skill-row" key={skill}>
                  <label className="profile-checkbox">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={alreadySaved}
                      onChange={(event) => setSelectedSkills((current) => event.target.checked
                        ? [...current, skill]
                        : current.filter((item) => item !== skill))}
                    />
                    <span>
                      {skill}
                      {currentProfileSkills.has(skill.toLocaleLowerCase()) ? " · already in profile" : ""}
                      {alreadySaved ? " · saved as draft" : ""}
                    </span>
                  </label>
                  {checked ? (
                    <label className="questionnaire-skill-rating">
                      <span>{rating}/10 · {skillStrengthDescription(rating)}</span>
                      <input
                        type="range"
                        min="1"
                        max="10"
                        value={rating}
                        aria-label={`${skill} strength`}
                        aria-valuetext={skillStrengthDescription(rating)}
                        onChange={(event) => setRatings((current) => ({ ...current, [skill]: Number(event.target.value) }))}
                      />
                    </label>
                  ) : null}
                </div>
              );
            })}
          </fieldset>
          <fieldset className="profile-source-options">
            <legend>These experience sources apply to each selected item</legend>
            {sources.map(([value, label]) => (
              <label className="profile-checkbox" key={value}>
                <input
                  type="checkbox"
                  checked={selectedSources.includes(value)}
                  onChange={(event) => setSelectedSources((current) => event.target.checked
                    ? [...current, value]
                    : current.filter((source) => source !== value))}
                />
                {label}
              </label>
            ))}
          </fieldset>
        </>
      ) : (
        <>
          <h3>{step.question}</h3>
          <label>Your example (Finnish)<textarea value={textFi} onChange={(event) => setTextFi(event.target.value)} /></label>
          <label>Your example (English)<textarea value={textEn} onChange={(event) => setTextEn(event.target.value)} /></label>
        </>
      )}
      <div className="questionnaire-actions">
        <button type="button" disabled={saving || !canSave} onClick={() => void saveCurrent()}>
          {saving ? "Saving…" : step.kind === "skills" ? `Save ${selectedSkills.length} draft skill${selectedSkills.length === 1 ? "" : "s"} and continue` : "Save draft and continue"}
        </button>
        <button type="button" disabled={saving} onClick={() => advance(nextGroupIndex)}>Skip this group</button>
        <button type="button" disabled={saving} onClick={onClose}>Exit</button>
      </div>
      {savedSkills.length > 0 && error ? <p className="profile-form-hint">{savedSkills.length} skill drafts already saved. Retry to save the remaining selected skills.</p> : null}
      {error ? <p className="error-message" role="alert">{error}</p> : null}
    </section>
  );
}
