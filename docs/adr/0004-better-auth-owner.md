# 0004: Better Auth owner-only Google sign-in

- Status: ACCEPTED FOR IMPLEMENTATION
- Date: 2026-12-19

## Context

The application is private and single-owner. It needs Google sign-in with no
public registration, server-side authorization, secure cookies, and D1-backed
sessions.

The owner confirmed `sebastian.lehto@gmail.com` as the allowlist email.

## Decision

Use Better Auth 1.7.x with Google social sign-in and D1 native database access.

Configuration:

- email/password sign-in is disabled;
- only the configured owner email can create a user;
- user creation is rejected by a Better Auth database hook for any other email;
- the app uses D1 tables for Better Auth users, sessions, accounts, and
  verifications;
- auth secrets are server-only Cloudflare bindings;
- protected server handlers use `requireOwner` and validate the session;
- no public registration or invitation flow is enabled.

## Consequences

- Google OAuth client ID and secret are still required before live sign-in.
- The owner email is stored as a server-side text binding.
- Better Auth session cookies are HTTP-only and managed by the library.
- Auth schema migration `0003_auth_schema.sql` is required.
- The local auth integration test uses a fake D1 database and no live Google
  credentials.
