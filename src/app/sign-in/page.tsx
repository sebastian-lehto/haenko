"use client";

import { authClient } from "@/lib/auth-client";

export default function SignInPage() {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <p className="eyebrow">Private workspace</p>
        <h1>Sign in to Haenko</h1>
        <p>This private application is restricted to the owner.</p>
        <button
          className="btn-primary"
          type="button"
          onClick={() =>
            authClient.signIn.social({
              provider: "google",
              callbackURL: "/",
            })
          }
        >
          Continue with Google
        </button>
      </section>
    </main>
  );
}
