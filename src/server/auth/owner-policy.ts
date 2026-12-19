export function isAllowedOwnerEmail(
  email: string,
  ownerEmail: string,
): boolean {
  return (
    email.trim().toLocaleLowerCase("en-US") ===
    ownerEmail.trim().toLocaleLowerCase("en-US")
  );
}
