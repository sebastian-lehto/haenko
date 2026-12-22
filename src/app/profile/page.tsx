"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import type {
  ProfileFact,
  ProfileFactInput,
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

export default function ProfilePage() {
  const router = useRouter();
  const [facts, setFacts] = useState<ProfileFact[]>([]);
  const [draft, setDraft] = useState<ProfileFactInput>(emptyFact);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      setError("Could not create the profile fact.");
      return;
    }
    setDraft(emptyFact);
    setEditingId(null);
    await loadFacts();
  }

  function startEdit(fact: ProfileFact) {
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

  return (
    <main className="profile-page">
      <h1>Developer profile</h1>
      {error ? <p className="error-message" role="alert">{error}</p> : null}

      <section>
        <h2>Add a fact</h2>
        <div className="profile-form">
          <label>
            Category
            <select
              value={draft.category}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  category: event.target.value as ProfileFactInput["category"],
                })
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
          <label>
            Finnish text
            <textarea
              value={draft.textFi}
              onChange={(event) =>
                setDraft({ ...draft, textFi: event.target.value })
              }
            />
          </label>
          <label>
            English text
            <textarea
              value={draft.textEn}
              onChange={(event) =>
                setDraft({ ...draft, textEn: event.target.value })
              }
            />
          </label>
          <label>
            Approval
            <select
              value={draft.approval}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  approval: event.target
                    .value as ProfileFactInput["approval"],
                })
              }
            >
              <option value="draft">Draft</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </label>
          <button type="button" onClick={() => void saveDraft()}>
            {editingId ? "Save fact" : "Add fact"}
          </button>
        </div>
      </section>

      <section>
        <h2>Facts</h2>
        <ul className="profile-facts">
          {facts.map((fact) => (
            <li className="profile-fact" key={fact.id}>
              <strong>{fact.category}</strong>
              <p>{fact.textFi}</p>
              <p>{fact.textEn}</p>
              <small>
                {fact.approval} · {fact.languageReview}
              </small>
              <button
                type="button"
                onClick={() => startEdit(fact)}
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => void deleteFact(fact.id)}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
