# Collaborative Docs

Collaborative Docs is a Next.js rich-text editor with Supabase Auth and Postgres
storage. Users create documents, import text files, and share documents with
other registered accounts by email.

## Requirements

- Node.js 22.6 or newer
- npm
- A Supabase project

## Supabase setup

1. Create a Supabase project.
2. In **Project Settings → API Keys**, copy the project URL and a
   **Publishable key**. A legacy `anon` key is also supported.
3. Copy `.env.example` to `.env.local` and fill in the values:

   ```text
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

   If you do not already have `.env.local`, create it in PowerShell with
   `Copy-Item .env.example .env.local`; otherwise edit the existing file.
   Never use a `service_role` or `sb_secret_` key in a `NEXT_PUBLIC_` variable.
4. Open **SQL Editor** in the Supabase Dashboard and run all files in
   `supabase/migrations/` in filename order for a new setup. The first creates
   Auth-linked profiles, `collab_documents`, `collab_document_shares`,
   owner/collaborator access policies, and the functions used to share by
   email. The second backfills profiles for Auth accounts that already existed.
   The third adds a secure document-creation function that derives the owner
   from the signed-in Supabase identity. Existing `users`, `documents`, and
   `document_shares` tables are left untouched.

   If you already ran the initial schema migration, do not run it again. Run
   only later migration files that have not yet been applied.
5. In **Authentication → Providers**, enable Email. Configure the site URL and
   redirect URLs for local development (`http://localhost:3000`) and the
   deployed site. If email confirmation is enabled, new users must confirm
   their address before signing in.

## Run locally

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Restart the server after
changing `.env.local`.

## Use the product

1. Create an account and sign in.
2. Create a document or import a `.txt` or `.md` file up to 1 MB. Imported
   Markdown supports headings, bold/italic text, quotes, and bullet lists.
3. Edit the document with the rich-text toolbar. Changes are saved to Supabase.
4. To share, enter the collaborator’s email and click the share icon. They must
   have registered with that email first.
5. Sign in as the collaborator to see the document under **Shared with you**.
   Collaborators can edit shared documents; only the owner can grant access.

## Tests and checks

```bash
npm test
npm run lint
npx tsc --noEmit
npm run build
```

The automated tests cover document row mapping, safe text/Markdown import, and
actionable Supabase error handling.
The Supabase policies are defined in the migration and should also be exercised
against a configured project with two test accounts before production use.

## Deploy to Vercel

1. Push the project to a Git provider and import it into Vercel.
2. Add `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in Vercel project environment
   variables.
3. Deploy with the default Next.js build settings.
4. Add the deployed domain to Supabase Auth’s site URL and redirect URL
   allowlist.
5. Test sign-up, document creation, sharing, and access as a second account.

## Architecture

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the data model and security
decisions. An AI workflow disclosure is in
[`AI_WORKFLOW.md`](./AI_WORKFLOW.md).
