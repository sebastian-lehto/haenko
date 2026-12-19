"use client";

import { authClient } from "@/lib/auth-client";

export default function SignInPage() {
  return (
    <main>
      <h1>Sign in to Haenko</h1>
      <p>This private application is restricted to the owner.</p>
      <button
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
    </main>
  );
}
