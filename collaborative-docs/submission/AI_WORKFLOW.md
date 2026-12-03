# AI Workflow Note

## Use of AI

An AI coding assistant helped implement the document editor, Supabase Auth
integration, Postgres migration, row-level security policies, import handling,
and project documentation. The assistant also helped diagnose the earlier
invalid Supabase key and the Next.js prerender behavior encountered while
building the editor.

## Engineering decisions

- Used Supabase Auth and Postgres rather than treating browser-selected demo
  users as real identities.
- Kept the browser key public and moved authorization into RLS policies and
  restricted database functions.
- Added typed client models and focused tests for database row mapping and
  safely converting imported text/Markdown to editor HTML.
- Documented that concurrent edits are not merged and that actual database
  behavior must be verified with configured Supabase accounts.

## Verification and remaining review

The source was checked with the project’s lint, TypeScript, unit-test, and
production-build commands. The Supabase project is reachable and its initial schema migration has been
applied, but the authenticated RLS path still needs end-to-end verification.
Follow-up migrations backfill existing profiles and create documents using the
authenticated database identity. Apply any unapplied migrations, verify sharing
with two accounts, configure the deployment, and record the walkthrough video.

No Supabase secret or service-role key should be committed or shared with the
AI assistant. Use local environment variables and the Supabase dashboard for
credentials.
