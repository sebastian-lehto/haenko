import "server-only";

import { createAuth, type AuthEnvironment } from "./auth";
import { isAllowedOwnerEmail } from "./owner-policy";

export async function requireOwner(
  request: Request,
  env: AuthEnvironment,
) {
  const session = await createAuth(env).api.getSession({
    headers: request.headers,
  });

  if (
    !session ||
    !isAllowedOwnerEmail(session.user.email, env.OWNER_EMAIL)
  ) {
    return null;
  }

  return session;
}
