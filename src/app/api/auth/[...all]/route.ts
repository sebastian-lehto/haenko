import { createAuth } from "../../../../server/auth/auth";

export async function GET(request: Request) {
  const { env } = await import("cloudflare:workers");
  return createAuth(env).handler(request);
}

export async function POST(request: Request) {
  const { env } = await import("cloudflare:workers");
  return createAuth(env).handler(request);
}
