import assert from "node:assert/strict";
import test from "node:test";
import { importFileContent, mapDocumentRow } from "./document-store.mts";
import { getSupabaseErrorMessage } from "./supabase-errors.mts";

test("database document rows map to the editor model without losing content", () => {
  const document = mapDocumentRow({
    id: "doc-1",
    title: "Meeting notes",
    content: "<h1>Agenda</h1><p>Discuss roadmap</p>",
    owner_id: "user-1",
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:30:00Z",
  });

  assert.equal(document.ownerId, "user-1");
  assert.equal(document.content, "<h1>Agenda</h1><p>Discuss roadmap</p>");
  assert.equal(document.updatedAt, "2026-12-01T10:30:00Z");
});

test("Markdown import preserves headings, lists, and inline formatting", () => {
  const html = importFileContent(
    "# Notes\n\n- **First** item\n- *Second* item\n\n> Follow up",
    "notes.md",
  );

  assert.match(html, /<h1>Notes<\/h1>/);
  assert.match(html, /<ul><li><strong>First<\/strong> item<\/li><li><em>Second<\/em> item<\/li><\/ul>/);
  assert.match(html, /<blockquote><p>Follow up<\/p><\/blockquote>/);
});

test("text and Markdown imports escape markup to prevent HTML injection", () => {
  const markdown = importFileContent(
    "# Notes\n\n<script>alert('unsafe')</script>",
    "notes.md",
  );
  const text = importFileContent("<img src=x onerror=alert(1)>", "notes.txt");

  assert.match(markdown, /&lt;script&gt;/);
  assert.doesNotMatch(markdown, /<script>/);
  assert.match(text, /&lt;img/);
  assert.doesNotMatch(text, /<img/);
});

test("empty Markdown files become a valid empty editor paragraph", () => {
  assert.equal(importFileContent(" \n ", "empty.md"), "<p></p>");
});

test("Supabase schema errors explain how to apply all migrations", () => {
  const message = getSupabaseErrorMessage({
    code: "PGRST205",
    message: "Could not find table in schema cache",
  });

  assert.match(message, /every SQL file in supabase\/migrations\//);
});

test("plain Supabase error objects keep their diagnostic message", () => {
  assert.equal(
    getSupabaseErrorMessage({ message: "Invalid API key" }),
    "Invalid API key",
  );
});

test("Supabase RLS errors preserve the diagnostic without suggesting an unrelated FK fix", () => {
  const message = getSupabaseErrorMessage({
    code: "42501",
    message: "new row violates row-level security policy",
  });

  assert.match(message, /new row violates row-level security policy/);
  assert.match(message, /sign out and back in/);
  assert.doesNotMatch(message, /profile backfill migration/);
});

test("Supabase profile foreign-key errors suggest running the backfill", () => {
  const message = getSupabaseErrorMessage({
    code: "23503",
    message: "insert or update violates foreign key constraint",
  });

  assert.match(message, /profile backfill migration/);
});
