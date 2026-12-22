"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Dispatch, SetStateAction } from "react";
import { ProfileQuestionnaire } from "./profile-questionnaire";

import type {
  ProfileFact,
  ProfileFactInput,
} from "@/server/profile/profile-fact";
import {
  EDUCATION_LEVELS,
  LANGUAGE_LEVELS,
  SKILL_EXPERIENCE_SOURCES,
} from "@/server/profile/profile-fact";

const emptyFact: ProfileFactInput = {
  category: "skills",
  textFi: "",
  textEn: "",
  approval: "draft",
  skillLevel: null,
  experienceType: null,
  ownership: null,
  structuredMetadata: {},
};

const profileSections = {
  summary: [
    { category: "education", title: "Education" },
    { category: "work_experience", title: "Work experience" },
    { category: "languages", title: "Languages" },
  ],
} as const;

function metadataString(metadata: Record<string, unknown>, key: string): string {
  return typeof metadata[key] === "string" ? metadata[key] : "";
}

function metadataStringArray(metadata: Record<string, unknown>, key: string): string[] {
  const value = metadata[key];
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

const experienceSourceLabels = {
  studies: "Studies",
  team_projects: "Team projects",
  personal_projects: "Personal projects",
  work_experience: "Real work experience",
  self_learning: "Self-directed learning",
} as const;

function safeRepositoryUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function editorValidationError(draft: ProfileFactInput): string | null {
  const metadata = draft.structuredMetadata;
  if (draft.category === "skills") {
    if (
      typeof metadata.skillStrength !== "number" ||
      !Number.isInteger(metadata.skillStrength) ||
      metadata.skillStrength < 1 ||
      metadata.skillStrength > 10
    ) {
      return "Choose a perceived strength from 1 to 10.";
    }
    if (metadataStringArray(metadata, "experienceSources").length === 0) {
      return "Select at least one experience source.";
    }
  }
  if (draft.category === "projects") {
    if (!metadataString(metadata, "projectName").trim()) return "Enter a project name.";
    if (!metadataString(metadata, "descriptionFi").trim()) return "Enter the Finnish description.";
    if (!metadataString(metadata, "descriptionEn").trim()) return "Enter the English description.";
    const repositoryUrl = metadataString(metadata, "repositoryUrl").trim();
    if (repositoryUrl && !safeRepositoryUrl(repositoryUrl)) return "Enter a valid HTTP or HTTPS repository link.";
  }
  if (draft.category === "education") {
    if (!metadataString(metadata, "institution").trim()) return "Enter an institution.";
    if (!metadataString(metadata, "educationLevel")) return "Choose an education level.";
  }
  if (draft.category === "languages") {
    if (!metadataString(metadata, "languageName").trim()) return "Enter a language.";
    if (!metadataString(metadata, "languageLevel")) return "Choose a proficiency level.";
  }
  if (!draft.textFi.trim() || !draft.textEn.trim()) {
    return "Complete the Finnish and English text fields.";
  }
  return null;
}

function FactEditor({
  draft,
  setDraft,
  onSave,
  onCancel,
  editing,
}: {
  draft: ProfileFactInput;
  setDraft: Dispatch<SetStateAction<ProfileFactInput>>;
  onSave: () => void;
  onCancel?: () => void;
  editing: boolean;
}) {
  const metadata = draft.structuredMetadata;
  const selectedSources = metadataStringArray(metadata, "experienceSources");
  const [technologiesDraft, setTechnologiesDraft] = useState(
    metadataStringArray(metadata, "personalTechnologies").join(", "),
  );

  function updateMetadata(key: string, value: unknown) {
    setDraft((current) => ({
      ...current,
      structuredMetadata: { ...current.structuredMetadata, [key]: value },
    }));
  }

  function updateSkillName(value: string) {
    setDraft((current) => ({
      ...current,
      textFi: value,
      textEn: value,
      structuredMetadata: {
        ...current.structuredMetadata,
        skillName: value,
      },
    }));
  }

  function updateSkillSources(sources: string[]) {
    const experienceType = sources.includes("work_experience")
      ? "paid_other"
      : sources.includes("team_projects")
        ? "team_project"
        : sources.includes("personal_projects")
          ? "personal_project"
          : sources.includes("studies")
            ? "studies"
            : null;
    const skillLevel = sources.includes("work_experience")
      ? "professional"
      : sources.includes("team_projects") || sources.includes("personal_projects")
        ? "project"
        : sources.includes("studies")
          ? "coursework"
          : "exposure";

    setDraft((current) => ({
      ...current,
      experienceType,
      skillLevel,
      structuredMetadata: {
        ...current.structuredMetadata,
        experienceSources: sources,
      },
    }));
  }

  function updateEducation(institution: string, level: string) {
    const text = [level, institution].filter(Boolean).join(" — ");
    setDraft((current) => ({
      ...current,
      textFi: text,
      textEn: text,
      structuredMetadata: {
        ...current.structuredMetadata,
        institution,
        educationLevel: level,
      },
    }));
  }

  function updateLanguage(name: string, level: string) {
    const text = [name, level].filter(Boolean).join(": ");
    setDraft((current) => ({
      ...current,
      textFi: text,
      textEn: text,
      structuredMetadata: {
        ...current.structuredMetadata,
        languageName: name,
        languageLevel: level,
      },
    }));
  }

  function updateProjectField(key: string, value: string) {
    setDraft((current) => {
      const nextMetadata = {
        ...current.structuredMetadata,
        descriptionFi:
          typeof current.structuredMetadata.descriptionFi === "string"
            ? current.structuredMetadata.descriptionFi
            : current.textFi,
        descriptionEn:
          typeof current.structuredMetadata.descriptionEn === "string"
            ? current.structuredMetadata.descriptionEn
            : current.textEn,
        [key]: value,
      };
      const projectName = metadataString(nextMetadata, "projectName");
      const descriptionFi = metadataString(nextMetadata, "descriptionFi");
      const descriptionEn = metadataString(nextMetadata, "descriptionEn");
      const technologies = metadataStringArray(nextMetadata, "personalTechnologies");
      const technologyLine = technologies.length
        ? `Technologies personally used: ${technologies.join(", ")}`
        : "";
      const prefix = projectName ? `${projectName}. ` : "";

      return {
        ...current,
        textFi: [prefix + descriptionFi, technologyLine].filter(Boolean).join(" "),
        textEn: [prefix + descriptionEn, technologyLine].filter(Boolean).join(" "),
        structuredMetadata: nextMetadata,
      };
    });
  }

  function updateProjectTechnologies(value: string) {
    const technologies = value
      .split(",")
      .map((technology) => technology.trim())
      .filter(Boolean);
    setDraft((current) => {
      const nextMetadata = {
        ...current.structuredMetadata,
        descriptionFi:
          typeof current.structuredMetadata.descriptionFi === "string"
            ? current.structuredMetadata.descriptionFi
            : current.textFi,
        descriptionEn:
          typeof current.structuredMetadata.descriptionEn === "string"
            ? current.structuredMetadata.descriptionEn
            : current.textEn,
        personalTechnologies: technologies,
      };
      const projectName = metadataString(nextMetadata, "projectName");
      const descriptionFi = metadataString(nextMetadata, "descriptionFi");
      const descriptionEn = metadataString(nextMetadata, "descriptionEn");
      const technologyLine = technologies.length
        ? `Technologies personally used: ${technologies.join(", ")}`
        : "";
      const prefix = projectName ? `${projectName}. ` : "";

      return {
        ...current,
        textFi: [prefix + descriptionFi, technologyLine].filter(Boolean).join(" "),
        textEn: [prefix + descriptionEn, technologyLine].filter(Boolean).join(" "),
        structuredMetadata: nextMetadata,
      };
    });
  }

  const projectName = metadataString(metadata, "projectName");
  const projectDescriptionFi = typeof metadata.descriptionFi === "string"
    ? metadata.descriptionFi
    : draft.textFi;
  const projectDescriptionEn = typeof metadata.descriptionEn === "string"
    ? metadata.descriptionEn
    : draft.textEn;
  const validationError = editorValidationError(draft);

  return (
    <div className="profile-form">
      <label>
        Category
        <select
          value={draft.category}
          onChange={(event) =>
            setDraft((current) => ({
              ...current,
              category: event.target.value as ProfileFactInput["category"],
              skillLevel: null,
              experienceType: null,
              ownership: null,
              structuredMetadata: {},
            }))
          }
        >
          <option value="education">Education</option>
          <option value="skills">Skills</option>
          <option value="projects">Projects</option>
          <option value="work_experience">Work experience</option>
          <option value="languages">Languages</option>
          <option value="working_practices">Working practices</option>
        </select>
      </label>
      {draft.category === "skills" ? (
        <>
          <label>
            Skill or technology
            <input
              value={metadataString(metadata, "skillName") || draft.textFi}
              onChange={(event) => updateSkillName(event.target.value)}
              placeholder="For example React or SQL"
            />
          </label>
          <label>
            Perceived strength: {typeof metadata.skillStrength === "number" ? metadata.skillStrength : "not rated"}/10
            <select
              value={typeof metadata.skillStrength === "number" ? String(metadata.skillStrength) : ""}
              onChange={(event) => updateMetadata("skillStrength", Number(event.target.value))}
            >
              <option value="" disabled>Choose 1–10</option>
              {Array.from({ length: 10 }, (_, index) => index + 1).map((level) => (
                <option key={level} value={level}>{level}</option>
              ))}
            </select>
          </label>
          <fieldset className="profile-source-options">
            <legend>Experience comes from</legend>
            {SKILL_EXPERIENCE_SOURCES.map((source) => {
              return (
                <label className="profile-checkbox" key={source}>
                  <input
                    type="checkbox"
                    checked={selectedSources.includes(source)}
                    onChange={(event) =>
                      updateSkillSources(
                        event.target.checked
                          ? [...selectedSources, source]
                          : selectedSources.filter((item) => item !== source),
                      )
                    }
                  />
                  {experienceSourceLabels[source]}
                </label>
              );
            })}
          </fieldset>
        </>
      ) : null}
      {draft.category === "projects" ? (
        <>
          <label>
            Project name
            <input
              value={projectName}
              onChange={(event) => updateProjectField("projectName", event.target.value)}
            />
          </label>
          <label>
            Description (Finnish)
            <textarea
              value={projectDescriptionFi}
              onChange={(event) => updateProjectField("descriptionFi", event.target.value)}
            />
          </label>
          <label>
            Description (English)
            <textarea
              value={projectDescriptionEn}
              onChange={(event) => updateProjectField("descriptionEn", event.target.value)}
            />
          </label>
          <label>
            Technologies you personally used (comma-separated)
            <input
              value={technologiesDraft}
              onChange={(event) => setTechnologiesDraft(event.target.value)}
              onBlur={() => updateProjectTechnologies(technologiesDraft)}
              placeholder="React, TypeScript, PostgreSQL"
            />
          </label>
          <label>
            Repository link (optional)
            <input
              type="url"
              value={metadataString(metadata, "repositoryUrl")}
              onChange={(event) => updateProjectField("repositoryUrl", event.target.value)}
              placeholder="https://github.com/..."
            />
          </label>
        </>
      ) : null}
      {draft.category === "education" ? (
        <>
          <label>
            Institution
            <input
              value={metadataString(metadata, "institution") || draft.textFi}
              onChange={(event) => updateEducation(event.target.value, metadataString(metadata, "educationLevel"))}
            />
          </label>
          <label>
            Education level
            <select
              value={metadataString(metadata, "educationLevel")}
              onChange={(event) => updateEducation(metadataString(metadata, "institution") || draft.textFi, event.target.value)}
            >
              <option value="">Choose a level</option>
              {EDUCATION_LEVELS.map((level) => <option key={level}>{level}</option>)}
            </select>
          </label>
        </>
      ) : null}
      {draft.category === "languages" ? (
        <>
          <label>
            Language
            <input
              value={metadataString(metadata, "languageName") || draft.textFi.split(":")[0]}
              onChange={(event) => updateLanguage(event.target.value, metadataString(metadata, "languageLevel"))}
            />
          </label>
          <label>
            Proficiency
            <select
              value={metadataString(metadata, "languageLevel")}
              onChange={(event) => updateLanguage(metadataString(metadata, "languageName") || draft.textFi.split(":")[0], event.target.value)}
            >
              <option value="">Choose a level</option>
              {LANGUAGE_LEVELS.map((level) => <option key={level}>{level}</option>)}
            </select>
          </label>
        </>
      ) : null}
      {draft.category === "working_practices" || draft.category === "work_experience" ? (
        <>
          <label>
            Finnish text
            <textarea
              value={draft.textFi}
              onChange={(event) => setDraft((current) => ({ ...current, textFi: event.target.value }))}
            />
          </label>
          <label>
            English text
            <textarea
              value={draft.textEn}
              onChange={(event) => setDraft((current) => ({ ...current, textEn: event.target.value }))}
            />
          </label>
        </>
      ) : null}
      <label>
        Approval
        <select
          value={draft.approval}
          onChange={(event) =>
            setDraft((current) => ({
              ...current,
              approval: event.target.value as ProfileFactInput["approval"],
            }))
          }
        >
          <option value="draft">Draft</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </label>
      <div>
        <button type="button" onClick={onSave} disabled={validationError !== null}>
          {editing ? "Save fact" : "Add fact"}
        </button>
        {onCancel ? (
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
      </div>
      {validationError ? <p className="profile-form-hint">{validationError}</p> : null}
    </div>
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const [facts, setFacts] = useState<ProfileFact[]>([]);
  const [draft, setDraft] = useState<ProfileFactInput>(emptyFact);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [questionnaireOpen, setQuestionnaireOpen] = useState(false);
  const [githubUsername, setGithubUsername] = useState("");
  const [githubRepos, setGithubRepos] = useState<Array<{ name: string; description: string | null; language: string | null; html_url: string }>>([]);
  const [githubProject, setGithubProject] = useState<{ name: string; url: string; summary: string; technologies: string[] } | null>(null);
  const [githubError, setGithubError] = useState<string | null>(null);
  const [githubBusy, setGithubBusy] = useState(false);

  async function loadFacts() {
    const response = await fetch("/api/profile");
    if (response.status === 401) {
      router.push("/sign-in");
      return;
    }
    if (!response.ok) {
      setError("Could not load profile facts.");
      return;
    }
    const data = (await response.json()) as { facts: ProfileFact[] };
    setFacts(data.facts);
  }

  async function saveQuestionnaireFact(fact: ProfileFactInput) {
    const response = await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fact),
    });
    if (!response.ok) throw new Error("Could not save this draft fact.");
    await loadFacts();
  }

  async function loadGithubRepositories() {
    setGithubBusy(true);
    setGithubError(null);
    setGithubProject(null);
    try {
      const response = await fetch(`/api/profile/github?username=${encodeURIComponent(githubUsername)}`);
      const payload = await response.json() as { repositories?: typeof githubRepos; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not load GitHub repositories.");
      setGithubRepos(payload.repositories ?? []);
    } catch (cause) {
      setGithubError(cause instanceof Error ? cause.message : "GitHub import failed.");
    } finally {
      setGithubBusy(false);
    }
  }

  async function inspectGithubRepository(repository: string) {
    setGithubBusy(true);
    setGithubError(null);
    try {
      const response = await fetch(`/api/profile/github?username=${encodeURIComponent(githubUsername)}&repository=${encodeURIComponent(repository)}`);
      const payload = await response.json() as { project?: NonNullable<typeof githubProject>; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not inspect repository.");
      setGithubProject(payload.project ?? null);
    } catch (cause) {
      setGithubError(cause instanceof Error ? cause.message : "GitHub import failed.");
    } finally {
      setGithubBusy(false);
    }
  }

  useEffect(() => {
    let active = true;

    void fetch("/api/profile")
      .then(async (response) => {
        if (response.status === 401) {
          router.push("/sign-in");
          return;
        }
        if (!response.ok) {
          if (active) {
            setError("Could not load profile facts.");
          }
          return;
        }
        const data = (await response.json()) as { facts: ProfileFact[] };
        if (active) {
          setFacts(data.facts);
        }
      })
      .catch(() => {
        if (active) {
          setError("Could not load profile facts.");
        }
      });

    return () => {
      active = false;
    };
  }, [router]);

  async function saveDraft() {
    const response = await fetch(
      editingId ? `/api/profile/${editingId}` : "/api/profile",
      {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
      },
    );
    if (!response.ok) {
      setError("Could not save the profile fact.");
      return;
    }
    setDraft(emptyFact);
    setEditingId(null);
    await loadFacts();
  }

  function startEdit(fact: ProfileFact) {
    setError(null);
    setEditingId(fact.id);
    setDraft({
      category: fact.category,
      textFi: fact.textFi,
      textEn: fact.textEn,
      approval: fact.approval,
      skillLevel: fact.skillLevel,
      experienceType: fact.experienceType,
      ownership: fact.ownership,
      structuredMetadata: fact.structuredMetadata,
    });
  }

  async function deleteFact(id: string) {
    const response = await fetch(`/api/profile/${id}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      setError("Could not delete the profile fact.");
      return;
    }
    await loadFacts();
  }

  function cancelEdit() {
    setEditingId(null);
    setDraft(emptyFact);
    setError(null);
  }

  function renderFact(fact: ProfileFact) {
    return (
      <li className="profile-fact" key={fact.id}>
        {editingId === fact.id ? (
          <>
            <strong>Editing {fact.category.replaceAll("_", " ")}</strong>
            <FactEditor
              draft={draft}
              setDraft={setDraft}
              onSave={() => void saveDraft()}
              onCancel={cancelEdit}
              editing
            />
          </>
        ) : (
          <>
            {fact.category === "skills" ? (
              <>
                <strong>{metadataString(fact.structuredMetadata, "skillName") || fact.textFi}</strong>
                <div className="profile-fact-meta">
                  <span className="profile-rating">
                    Strength {typeof fact.structuredMetadata.skillStrength === "number"
                      ? `${fact.structuredMetadata.skillStrength}/10`
                      : "not rated"}
                  </span>
                  {metadataStringArray(fact.structuredMetadata, "experienceSources").map((source) => (
                    <span className="profile-tag" key={source}>
                      {experienceSourceLabels[source as keyof typeof experienceSourceLabels] ?? source}
                    </span>
                  ))}
                </div>
              </>
            ) : null}
            {fact.category === "projects" ? (
              <>
                <strong>{metadataString(fact.structuredMetadata, "projectName") || "Project"}</strong>
                <p>{metadataString(fact.structuredMetadata, "descriptionFi") || fact.textFi}</p>
                <p>{metadataString(fact.structuredMetadata, "descriptionEn") || fact.textEn}</p>
                {metadataStringArray(fact.structuredMetadata, "personalTechnologies").length > 0 ? (
                  <div className="profile-fact-meta" aria-label="Technologies personally used">
                    {metadataStringArray(fact.structuredMetadata, "personalTechnologies").map((technology) => (
                      <span className="profile-tag" key={technology}>{technology}</span>
                    ))}
                  </div>
                ) : null}
                {safeRepositoryUrl(metadataString(fact.structuredMetadata, "repositoryUrl")) ? (
                  <a
                    className="profile-repository-link"
                    href={safeRepositoryUrl(metadataString(fact.structuredMetadata, "repositoryUrl")) ?? undefined}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View repository
                  </a>
                ) : null}
              </>
            ) : null}
            {fact.category === "education" ? (
              <>
                <strong>{metadataString(fact.structuredMetadata, "institution") || fact.textFi}</strong>
                {metadataString(fact.structuredMetadata, "educationLevel") ? (
                  <p>{metadataString(fact.structuredMetadata, "educationLevel")}</p>
                ) : null}
              </>
            ) : null}
            {fact.category === "languages" ? (
              <>
                <strong>
                  {metadataString(fact.structuredMetadata, "languageName") || fact.textFi.split(":")[0]}
                </strong>
                <p>
                  {metadataString(fact.structuredMetadata, "languageLevel") || fact.textFi.split(":").slice(1).join(":").trim()}
                </p>
              </>
            ) : null}
            {fact.category === "working_practices" || fact.category === "work_experience" ? (
              <>
                <strong>{fact.category.replaceAll("_", " ")}</strong>
                <p>{fact.textFi}</p>
                <p>{fact.textEn}</p>
              </>
            ) : null}
            <small>
              {fact.approval} · {fact.languageReview}
            </small>
            <button type="button" onClick={() => startEdit(fact)}>
              Edit
            </button>
            <button type="button" onClick={() => void deleteFact(fact.id)}>
              Delete
            </button>
          </>
        )}
      </li>
    );
  }

  function renderCategory(category: ProfileFact["category"], title: string) {
    const categoryFacts = facts.filter((fact) => fact.category === category);
    const categoryClass =
      category === "skills" ? "profile-category profile-skill-category" : "profile-category";
    return (
      <section className={categoryClass} key={category}>
        <h2>{title}</h2>
        <ul className="profile-facts">
          {categoryFacts.length > 0 ? (
            categoryFacts.map(renderFact)
          ) : (
            <li className="profile-empty">No facts added yet.</li>
          )}
        </ul>
      </section>
    );
  }

  return (
    <main className="profile-page">
      <h1>Developer profile</h1>
      {error ? <p className="error-message" role="alert">{error}</p> : null}

      <section className="profile-category profile-tools">
        <h2>Build your profile</h2>
        <p>Answer one prompt at a time. Answers are saved as drafts; existing facts are included too.</p>
        <button type="button" onClick={() => setQuestionnaireOpen((open) => !open)}>
          {questionnaireOpen ? "Close questionnaire" : "Start profile questionnaire"}
        </button>
        {questionnaireOpen ? <ProfileQuestionnaire onSave={saveQuestionnaireFact} onClose={() => setQuestionnaireOpen(false)} /> : null}
      </section>

      <details className="profile-category github-import">
        <summary>Suggest facts from a public GitHub profile</summary>
        <p>No GitHub login is used. Public repository metadata, languages, and README text are inspected. Suggestions stay drafts until you review them.</p>
        <div className="github-search">
          <label>GitHub username<input value={githubUsername} onChange={(event) => setGithubUsername(event.target.value)} placeholder="username" /></label>
          <button type="button" disabled={githubBusy || !githubUsername.trim()} onClick={() => void loadGithubRepositories()}>{githubBusy ? "Loading…" : "Find public repositories"}</button>
        </div>
        {githubError ? <p className="error-message" role="alert">{githubError}</p> : null}
        {githubRepos.length ? <label>Choose a repository<select defaultValue="" onChange={(event) => { if (event.target.value) void inspectGithubRepository(event.target.value); }}><option value="">Select repository</option>{githubRepos.map((repo) => <option key={repo.name} value={repo.name}>{repo.name}{repo.language ? ` · ${repo.language}` : ""}</option>)}</select></label> : null}
        {githubProject ? <div className="github-suggestion"><h3>{githubProject.name}</h3><p>{githubProject.summary || "No project summary found."}</p><p>Candidate technologies: {githubProject.technologies.join(", ") || "None detected"}</p><div className="github-suggestion-actions">{githubProject.technologies.map((technology) => <button key={technology} type="button" onClick={() => { setDraft({ ...emptyFact, category: "skills", textFi: technology, textEn: technology, structuredMetadata: { skillName: technology, experienceSources: [] } }); document.getElementById("add-profile-fact")?.setAttribute("open", ""); }}>Review {technology} skill</button>)}<button type="button" onClick={() => { setDraft({ ...emptyFact, category: "projects", textFi: githubProject.summary, textEn: githubProject.summary, structuredMetadata: { projectName: githubProject.name, descriptionFi: githubProject.summary, descriptionEn: githubProject.summary, personalTechnologies: githubProject.technologies, repositoryUrl: githubProject.url } }); document.getElementById("add-profile-fact")?.setAttribute("open", ""); }}>Review project suggestion</button></div></div> : null}
      </details>

      {editingId === null ? (
        <details id="add-profile-fact" className="profile-category profile-add-category">
          <summary>Add a fact</summary>
          <FactEditor
            key={`${draft.category}:${metadataString(draft.structuredMetadata, "projectName")}:${metadataStringArray(draft.structuredMetadata, "personalTechnologies").join(",")}`}
            draft={draft}
            setDraft={setDraft}
            onSave={() => void saveDraft()}
            editing={false}
          />
        </details>
      ) : null}

      <div className="profile-summary-grid">
        {profileSections.summary.map(({ category, title }) =>
          renderCategory(category, title),
        )}
      </div>

      <div className="profile-workspace-grid">
        {renderCategory("skills", "Skills")}
        <div className="profile-detail-column">
          {renderCategory("working_practices", "Working practices")}
          {renderCategory("projects", "Projects")}
        </div>
      </div>
    </main>
  );
}
