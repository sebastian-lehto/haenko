export interface SkillGroupDefinition {
  id: string;
  title: string;
  description: string;
  skills: string[];
}

export interface PracticePromptDefinition {
  id: string;
  title: string;
  question: string;
}

export interface JobFamilyQuestionnaireDefinition {
  id: string;
  label: string;
  skillGroups: SkillGroupDefinition[];
  practicePrompts: PracticePromptDefinition[];
}

// Keep job-family content in this data shape. New occupations can provide
// their own related skill groups and concrete practice prompts.
export const softwareDevelopmentQuestionnaire: JobFamilyQuestionnaireDefinition = {
  id: "software-development",
  label: "Software development",
  skillGroups: [
    {
      id: "languages-runtimes",
      title: "Languages and runtimes",
      description: "Select each language or runtime you have actually used.",
      skills: ["JavaScript", "TypeScript", "Python", "Java", "C#", ".NET", "Go", "Rust", "PHP", "Ruby", "C", "C++", "Kotlin", "Swift", "Node.js"],
    },
    {
      id: "web-frontend",
      title: "Web frontend",
      description: "Related browser technologies and interface frameworks.",
      skills: ["HTML", "CSS", "Sass", "Tailwind CSS", "React", "Next.js", "Vue", "Nuxt", "Angular", "Svelte", "Responsive design", "Web accessibility"],
    },
    {
      id: "backend-apis",
      title: "Backend and APIs",
      description: "Server frameworks, API styles, and API tooling.",
      skills: ["Express", "NestJS", "Django", "FastAPI", "Flask", "Spring", "ASP.NET Core", "Laravel", "REST APIs", "GraphQL", "gRPC", "OpenAPI"],
    },
    {
      id: "mobile-desktop",
      title: "Mobile and desktop applications",
      description: "Native and cross-platform application development.",
      skills: ["React Native", "Expo", "Flutter", "Android", "iOS", "Electron", ".NET MAUI"],
    },
    {
      id: "data-storage",
      title: "Databases, storage, and data processing",
      description: "Relational, document, cache, and data movement tools.",
      skills: ["SQL", "PostgreSQL", "MySQL", "SQLite", "MongoDB", "Redis", "DynamoDB", "Entity Framework", "Prisma", "Drizzle", "Database migrations", "Data pipelines", "Message queues"],
    },
    {
      id: "cloud-delivery",
      title: "Cloud, containers, and delivery",
      description: "Platforms and tools used to build, deploy, and operate software.",
      skills: ["AWS", "Microsoft Azure", "Google Cloud", "Cloudflare Workers", "Docker", "Kubernetes", "Terraform", "GitHub Actions", "GitLab CI", "CI/CD", "Linux", "Serverless"],
    },
    {
      id: "testing-quality",
      title: "Testing and code quality",
      description: "Testing tools and practices you have used directly.",
      skills: ["Unit testing", "Integration testing", "End-to-end testing", "Vitest", "Jest", "Playwright", "Cypress", "Pytest", "JUnit", "Robot Framework", "Static analysis", "Code review"],
    },
    {
      id: "security-operations",
      title: "Security, performance, and operations",
      description: "Practical techniques for safe and reliable software.",
      skills: ["Authentication and authorization", "OAuth/OIDC", "OWASP practices", "Secure coding", "Performance profiling", "Caching", "Logging", "Metrics and tracing", "Sentry", "Grafana", "Incident troubleshooting"],
    },
    {
      id: "tools-methods",
      title: "Developer tools and technical methods",
      description: "Everyday tools and concrete ways of organizing code.",
      skills: ["Git", "GitHub", "GitLab", "Pull requests", "Monorepos", "Design patterns", "Technical documentation", "Figma handoff", "AI coding assistants", "Prompting coding agents"],
    },
  ],
  practicePrompts: [
    { id: "delivery", title: "Planning and delivery", question: "Give an example of a task you planned and completed. What did you deliver, and how did you check it was done?" },
    { id: "debugging", title: "Debugging and problem solving", question: "Describe a defect or unfamiliar problem you investigated. What steps did you take and what changed?" },
    { id: "collaboration", title: "Collaboration and review", question: "Describe a team project, code review, or shared decision. What was your role?" },
    { id: "communication", title: "Communication", question: "How have you made technical progress, questions, or decisions clear to other people? Give an example." },
    { id: "learning", title: "Learning tools and technologies", question: "Describe how you learned a new technology for a concrete task. What did you build or change?" },
    { id: "ai-assisted-development", title: "AI-assisted development", question: "If applicable, how have you used coding assistants or agents, and how did you review and verify their output?" },
  ],
};
