export const SKILL_STRENGTH_DESCRIPTIONS = [
  "New to it",
  "Basic familiarity",
  "Can follow examples",
  "Can use with guidance",
  "Comfortable with common tasks",
  "Can work independently",
  "Can solve unfamiliar tasks",
  "Strong practical experience",
  "Can guide others",
  "Deep expertise",
] as const;

export function skillStrengthDescription(value: number): string {
  const index = Math.max(1, Math.min(10, Math.round(value))) - 1;
  return SKILL_STRENGTH_DESCRIPTIONS[index];
}
