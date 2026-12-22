import { NextResponse } from "next/server";
import { connection } from "next/server";
import { requireOwner } from "../../../../server/auth/require-owner";

type PublicRepository = {
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  default_branch: string;
  fork: boolean;
  archived: boolean;
};

const githubHeaders = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "Haenko-profile-suggestions",
};

async function githubJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { headers: githubHeaders });
  if (!response.ok) {
    throw new Error(response.status === 403 || response.status === 429
      ? "GitHub public API rate limit reached. Try again later."
      : response.status === 404 ? "GitHub profile or repository not found." : "GitHub public data could not be loaded.");
  }
  return response.json() as Promise<T>;
}

export async function GET(request: Request) {
  await connection();
  // Read request-specific input before importing the Workers-only binding so
  // Next does not execute this handler during static prerendering.
  const params = new URL(request.url).searchParams;
  const { env } = await import("cloudflare:workers");
  if (!(await requireOwner(request, env))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const username = params.get("username")?.trim() ?? "";
  const repository = params.get("repository")?.trim();
  if (!/^[A-Za-z0-9-]{1,39}$/.test(username)) {
    return NextResponse.json({ error: "Enter a valid public GitHub username." }, { status: 400 });
  }

  try {
    if (!repository) {
      const repos = await githubJson<PublicRepository[]>(
        `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=30&sort=updated`,
      );
      return NextResponse.json({ repositories: repos.filter((repo) => !repo.fork && !repo.archived).slice(0, 20) });
    }

    if (!/^[A-Za-z0-9_.-]{1,100}$/.test(repository)) {
      return NextResponse.json({ error: "Invalid repository name." }, { status: 400 });
    }
    const repoUrl = `https://api.github.com/repos/${encodeURIComponent(username)}/${encodeURIComponent(repository)}`;
    const [repo, languages] = await Promise.all([
      githubJson<PublicRepository>(repoUrl),
      githubJson<Record<string, number>>(`${repoUrl}/languages`),
    ]);
    const readme = await fetch(`${repoUrl}/readme`, { headers: githubHeaders });
    let readmeText = "";
    if (readme.ok) {
      const payload = await readme.json() as { content?: string; encoding?: string };
      if (payload.encoding === "base64" && payload.content) {
        const bytes = Uint8Array.from(
          atob(payload.content.replace(/\s/g, "")),
          (character) => character.charCodeAt(0),
        );
        readmeText = new TextDecoder().decode(bytes).slice(0, 12_000);
      }
    }
    const detected = new Set(Object.keys(languages));
    const known = ["React", "Next.js", "Vue", "Angular", "Node.js", "Express", "FastAPI", "Django", "Spring", "PostgreSQL", "SQLite", "MongoDB", "Docker", "Playwright", "Cypress", "GitHub Actions", "OpenAI API"];
    for (const technology of known) {
      if (new RegExp(`(^|[^a-z0-9])${technology.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`, "i").test(readmeText)) detected.add(technology);
    }
    const summary = repo.description || readmeText
      .split(/\n+/)
      .map((line) => line.replace(/^#+\s*/, "").replace(/[*`]/g, "").trim())
      .find((line) => line.length > 35 && !line.startsWith("!"))?.slice(0, 700) || "";
    return NextResponse.json({
      project: { name: repo.name, url: repo.html_url, summary, technologies: [...detected].slice(0, 30) },
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "GitHub import failed." }, { status: 502 });
  }
}
