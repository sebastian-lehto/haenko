import { NextResponse } from "next/server";

export async function GET() {
  let version = "dev";
  try {
    const { env } = await import("cloudflare:workers");
    version = (env as { VERSION?: string }).VERSION ?? "dev";
  } catch {
    // cloudflare:workers is unavailable outside the Workers runtime (e.g. unit tests).
  }
  return NextResponse.json({
    status: "ok",
    service: "haenko",
    version,
  });
}
