# Submission Contents

Upload the prepared `submission/` folder to Google Drive. Its source archive
excludes `.env.local`, `node_modules`, and `.next`.

## Included in this workspace

1. `collaborative-docs-source.zip` — application source and non-secret
   configuration template.
2. `README.md` — setup and run instructions.
3. `ARCHITECTURE.md` — architecture and security decisions.
4. `AI_WORKFLOW.md` — AI use and verification disclosure.
5. `SUBMISSION.md` — this inventory.
6. `WALKTHROUGH_VIDEO_URL.txt` — placeholder to replace with the recorded
   walkthrough URL.

## Required before final submission

- **Live product URL:** Not deployed yet. Add the public deployment URL here
  after deploying and configuring Supabase environment variables.
- **Walkthrough video URL:** Replace the pending value in
  `WALKTHROUGH_VIDEO_URL.txt` with a publicly viewable recording.
- **Google Drive folder:** Not created/uploaded from this workspace. Upload the
  source archive and deliverables above to one Drive folder.
- **Screenshots or demo GIF:** Not included yet. Capture the configured,
  working app after Supabase setup, especially signup, document creation,
  sharing, and the recipient view.
- **Supabase integration test:** Apply every migration in
  `supabase/migrations/` in filename order, then test the `collab_` tables and
  RLS policies using two registered accounts.

The project is not ready to submit until the pending items above are complete
and tested with two real Supabase accounts. A public deployment and Google
Drive upload require the project owner’s connected accounts.
