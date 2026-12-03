# Architecture Note

## Overview

```text
Next.js client
  ├─ Supabase Auth: email/password signup, sign-in, session persistence
  └─ Supabase Postgres (publishable key + user session)
       ├─ profiles: Auth-linked email and display name
       ├─ collab_documents: owner, title, rich-text HTML, timestamps
       └─ collab_document_shares: document-to-collaborator grants
```

The browser uses only the Supabase publishable key (or legacy anon key).
Database row-level security (RLS) is the access boundary; no service-role key
is shipped to the browser.

## Data and access

- An Auth trigger creates a `profiles` row for new accounts, and a backfill
  migration links accounts that existed before setup.
- Each `collab_documents` row has one immutable owner and stores Tiptap’s structured HTML
  content in Postgres.
- `create_collab_document` derives the new row's owner from `auth.uid()` inside
  a restricted security-definer function, instead of trusting an owner ID
  supplied by the browser. It also repairs a missing profile for that
  authenticated account.
- A `collab_document_shares` row grants the recipient editor access. Documents
  are listed by querying `collab_documents`; RLS returns owned and shared rows
  only.
- Sharing is performed through `share_document_with_email`, a restricted
  security-definer function that resolves an already-registered email and
  inserts a grant only when called by the document owner.
- `list_document_shares` returns collaborator details only to the owner.
- RLS policies and column-level grants prevent anonymous access, unauthorized
  sharing, and changing a document’s owner. Owners and invited collaborators
  can edit content; only owners can share.
- The project already had `users`, `documents`, and `document_shares` tables.
  The migration uses separate `collab_` tables to avoid altering or deleting
  that existing data.

## File import

`.txt` and `.md` files (maximum 1 MB) are imported into a new document.
Markdown headings, inline emphasis/code, quotes, and bullet lists are converted
to editor HTML. Input text is HTML-escaped before conversion. The resulting
content is stored with the document row, so a separate object-storage bucket
is not needed for this text-import workflow.

## Priorities and trade-offs

The priority is a small, end-to-end multi-user product with server-enforced
ownership and sharing, rather than a local-only mock. Supabase Auth avoids
inventing account management; RLS ensures authorization is checked by Postgres
even if a client is modified. Email lookup is isolated behind RPC functions
instead of exposing all profile addresses.

This version is not real-time collaborative editing: edits are persisted to
the same document, but simultaneous editing does not merge concurrent
keystrokes. It does not include revision history or document deletion. The
application and migration require a configured Supabase project to exercise
end-to-end.
