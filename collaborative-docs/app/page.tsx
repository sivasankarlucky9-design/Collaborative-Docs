"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import dynamic from "next/dynamic";
import { FileText, LogOut, Plus, Share2, Upload } from "lucide-react";
import {
  importFileContent,
  mapDocumentRow,
  type DocumentRecord,
  type SharedUser,
} from "../lib/document-store.mts";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "../lib/supabase";
import { getSupabaseErrorMessage } from "../lib/supabase-errors.mts";

const DocumentEditor = dynamic(() => import("./DocumentEditor"), {
  ssr: false,
  loading: () => (
    <div className="min-h-[55vh] px-5 py-8 text-sm text-slate-400 sm:px-12">
      Loading editor...
    </div>
  ),
});

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(
    null,
  );
  const [sharedUsers, setSharedUsers] = useState<SharedUser[]>([]);
  const [shareEmail, setShareEmail] = useState("");
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState("Saved");
  const supabaseRef = useRef<ReturnType<typeof getSupabaseBrowserClient> | null>(
    null,
  );
  const saveTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef<DocumentRecord | null>(null);

  const supabaseConfigured = isSupabaseConfigured();
  const currentUserId = session?.user.id ?? null;
  const selectedDocument =
    documents.find((document) => document.id === selectedDocumentId) ??
    documents[0] ??
    null;
  const isOwner = selectedDocument?.ownerId === currentUserId;
  const shareListDocumentId =
    isOwner && selectedDocument ? selectedDocument.id : null;

  const documentGroups = useMemo(
    () => ({
      owned: documents.filter((document) => document.ownerId === currentUserId),
      shared: documents.filter((document) => document.ownerId !== currentUserId),
    }),
    [documents, currentUserId],
  );

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;
    const timer = window.setTimeout(() => {
      if (!supabaseConfigured) {
        setAuthReady(true);
        return;
      }

      async function initializeAuth() {
        try {
          const client = getSupabaseBrowserClient();
          supabaseRef.current = client;
          const { data, error } = await client.auth.getSession();
          if (error) {
            throw error;
          }

          const { data: authListener } = client.auth.onAuthStateChange(
            (_event, nextSession) => {
              if (active) {
                setSession(nextSession);
                setErrorMessage(null);
                setAuthReady(true);
              }
            },
          );
          unsubscribe = () => authListener.subscription.unsubscribe();

          if (active) {
            setSession(data.session);
            setAuthReady(true);
          }
        } catch (error) {
          if (active) {
            setErrorMessage(getSupabaseErrorMessage(error));
            setAuthReady(true);
          }
        }
      }

      void initializeAuth();
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
      unsubscribe?.();
    };
  }, [supabaseConfigured]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      const client = supabaseRef.current;
      if (!currentUserId || !client) {
        setDocuments([]);
        setLoadingDocuments(false);
        return;
      }

      setLoadingDocuments(true);
      async function loadDocuments(
        supabaseClient: ReturnType<typeof getSupabaseBrowserClient>,
      ) {
        try {
          const { data, error } = await supabaseClient
            .from("collab_documents")
            .select("*")
            .order("updated_at", { ascending: false });
          if (error) {
            throw error;
          }

          if (active) {
            const loaded = (data ?? []).map((row) =>
              mapDocumentRow(row),
            );
            setDocuments(loaded);
            setSelectedDocumentId((selectedId) =>
              loaded.some((document) => document.id === selectedId)
                ? selectedId
                : (loaded[0]?.id ?? null),
            );
            setErrorMessage(null);
            setLoadingDocuments(false);
          }
        } catch (error) {
          if (active) {
            setErrorMessage(getSupabaseErrorMessage(error));
            setLoadingDocuments(false);
          }
        }
      }

      void loadDocuments(client);
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [currentUserId]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      const client = supabaseRef.current;
      if (!shareListDocumentId || !client) {
        setSharedUsers([]);
        return;
      }

      async function loadShares(
        supabaseClient: ReturnType<typeof getSupabaseBrowserClient>,
        documentId: string,
      ) {
        try {
          const { data, error } = await supabaseClient.rpc(
            "list_document_shares",
            { p_document_id: documentId },
          );
          if (!active) {
            return;
          }
          if (error) {
            throw error;
          }
          setSharedUsers(
            (data ?? []).map((user) => ({
              userId: user.user_id,
              email: user.email,
              displayName: user.display_name,
            })),
          );
        } catch (error) {
          if (active) {
            setErrorMessage(getSupabaseErrorMessage(error));
          }
        }
      }

      void loadShares(client, shareListDocumentId);
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [shareListDocumentId]);

  useEffect(
    () => () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    },
    [],
  );

  async function handleAuthSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = supabaseRef.current;
    if (!client) {
      setErrorMessage("Supabase is not configured. Check your .env.local file.");
      return;
    }

    setBusy(true);
    setErrorMessage(null);
    setNotice(null);
    try {
      if (authMode === "sign-up") {
        const { data, error } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: displayName.trim() } },
        });
        if (error) {
          throw error;
        }
        setNotice(
          data.session
            ? "Your account is ready."
            : "Account created. Check your email to confirm it, then sign in.",
        );
      } else {
        const { error } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          throw error;
        }
      }
      setPassword("");
    } catch (error) {
      setErrorMessage(getSupabaseErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function flushPendingSave() {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    const pendingDocument = pendingSaveRef.current;
    const client = supabaseRef.current;
    if (!pendingDocument || !client) {
      return;
    }

    pendingSaveRef.current = null;
    try {
      const { error } = await client
        .from("collab_documents")
        .update({
          title: pendingDocument.title,
          content: pendingDocument.content,
        })
        .eq("id", pendingDocument.id);
      if (error) {
        throw error;
      }
      if (!pendingSaveRef.current) {
        setSaveStatus("Saved");
      }
    } catch (error) {
      setErrorMessage(getSupabaseErrorMessage(error));
      setSaveStatus("Save failed");
    }
  }

  function scheduleDocumentSave(updatedDocument: DocumentRecord) {
    setDocuments((currentDocuments) =>
      currentDocuments.map((document) =>
        document.id === updatedDocument.id ? updatedDocument : document,
      ),
    );
    pendingSaveRef.current = updatedDocument;
    setSaveStatus("Saving...");
    setErrorMessage(null);
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      void flushPendingSave();
    }, 600);
  }

  async function createDocument(title = "Untitled document", content = "<p></p>") {
    const client = supabaseRef.current;
    if (!client || !session) {
      setErrorMessage("Sign in before creating a document.");
      return;
    }

    setBusy(true);
    setErrorMessage(null);
    try {
      const { data, error } = await client
        .rpc("create_collab_document", {
          p_title: title,
          p_content: content,
        })
        .single();
      if (error) {
        throw error;
      }

      const document = mapDocumentRow(data);
      setDocuments((currentDocuments) => [document, ...currentDocuments]);
      setSelectedDocumentId(document.id);
      setNotice(null);
      setSaveStatus("Saved");
    } catch (error) {
      setErrorMessage(getSupabaseErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleFileUpload(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    if (file.size > 1_000_000) {
      setErrorMessage("Files must be smaller than 1 MB.");
      return;
    }

    const extension = file.name.toLowerCase().split(".").pop();
    if (extension !== "txt" && extension !== "md") {
      setErrorMessage("Choose a .txt or .md file.");
      return;
    }

    try {
      const content = importFileContent(await file.text(), file.name);
      await createDocument(file.name.replace(/\.(txt|md)$/i, ""), content);
    } catch (error) {
      setErrorMessage(getSupabaseErrorMessage(error));
    }
  }

  async function handleShare() {
    const client = supabaseRef.current;
    if (!client || !selectedDocument || !shareEmail.trim()) {
      return;
    }

    setBusy(true);
    setErrorMessage(null);
    setNotice(null);
    try {
      const { data, error } = await client.rpc("share_document_with_email", {
        p_document_id: selectedDocument.id,
        p_email: shareEmail.trim(),
      });
      if (error) {
        throw error;
      }

      const recipient = data?.[0];
      if (recipient) {
        setSharedUsers((users) =>
          users.some((user) => user.userId === recipient.user_id)
            ? users
            : [
                ...users,
                {
                  userId: recipient.user_id,
                  email: recipient.email,
                  displayName: recipient.display_name,
                },
              ],
        );
        setNotice(`Shared with ${recipient.email}.`);
        setShareEmail("");
      }
    } catch (error) {
      setErrorMessage(getSupabaseErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    const client = supabaseRef.current;
    if (!client) {
      return;
    }

    setBusy(true);
    setErrorMessage(null);
    try {
      await flushPendingSave();
      const { error } = await client.auth.signOut();
      if (error) {
        throw error;
      }
      setDocuments([]);
      setSelectedDocumentId(null);
      setSharedUsers([]);
    } catch (error) {
      setErrorMessage(getSupabaseErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  if (!supabaseConfigured) {
    return <SupabaseSetup />;
  }

  if (!authReady) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600">
        Connecting to Supabase...
      </main>
    );
  }

  if (!session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-10 text-slate-900">
        <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-xl bg-blue-600 p-2 text-white">
              <FileText size={22} aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Collaborative Docs</h1>
              <p className="text-sm text-slate-500">
                Sign in to your shared workspace
              </p>
            </div>
          </div>

          <form className="space-y-4" onSubmit={handleAuthSubmit}>
            {authMode === "sign-up" && (
              <label className="block text-sm font-medium">
                Display name
                <input
                  autoComplete="name"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  required
                />
              </label>
            )}
            <label className="block text-sm font-medium">
              Email
              <input
                type="email"
                autoComplete="email"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label className="block text-sm font-medium">
              Password
              <input
                type="password"
                autoComplete={
                  authMode === "sign-up" ? "new-password" : "current-password"
                }
                minLength={8}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            {errorMessage && (
              <p className="text-sm text-red-700" role="alert">
                {errorMessage}
              </p>
            )}
            {notice && (
              <p className="text-sm text-emerald-700" role="status">
                {notice}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-blue-600 px-4 py-2.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {busy
                ? "Please wait..."
                : authMode === "sign-up"
                  ? "Create account"
                  : "Sign in"}
            </button>
          </form>

          <button
            type="button"
            className="mt-5 text-sm font-medium text-blue-700 hover:underline"
            onClick={() => {
              setAuthMode((mode) =>
                mode === "sign-in" ? "sign-up" : "sign-in",
              );
              setErrorMessage(null);
              setNotice(null);
            }}
          >
            {authMode === "sign-in"
              ? "Need an account? Sign up"
              : "Already have an account? Sign in"}
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-600 p-2 text-white">
              <FileText size={22} aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">
                Collaborative Docs
              </h1>
              <p className="text-xs text-slate-500">
                Your ideas, together
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="max-w-56 truncate text-sm text-slate-600">
              {session.user.email}
            </span>
            <button
              type="button"
              aria-label="Sign out"
              title="Sign out"
              disabled={busy}
              onClick={() => void handleSignOut()}
              className="rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <LogOut size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-5 py-8 sm:px-8 lg:grid-cols-[270px_minmax(0,1fr)]">
        <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Your documents</h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">
              {documents.length}
            </span>
          </div>

          <button
            type="button"
            disabled={busy}
            className="mb-2 flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            onClick={() => void createDocument()}
          >
            <Plus size={17} aria-hidden="true" />
            New document
          </button>
          <label
            htmlFor="document-upload"
            className="mb-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Upload size={16} aria-hidden="true" />
            Import .txt or .md
          </label>
          <input
            id="document-upload"
            className="sr-only"
            type="file"
            accept=".txt,.md,text/plain,text/markdown"
            onChange={handleFileUpload}
          />

          <DocumentList
            title="Owned by you"
            documents={documentGroups.owned}
            selectedId={selectedDocument?.id ?? null}
            onSelect={setSelectedDocumentId}
          />
          <DocumentList
            title="Shared with you"
            documents={documentGroups.shared}
            selectedId={selectedDocument?.id ?? null}
            onSelect={setSelectedDocumentId}
          />
          {loadingDocuments && (
            <p className="px-2 py-4 text-sm text-slate-500">
              Loading documents...
            </p>
          )}
          {!loadingDocuments && documents.length === 0 && (
            <p className="px-2 py-4 text-sm text-slate-500">
              No documents yet. Create one or ask someone to share a document
              with your account email.
            </p>
          )}
        </aside>

        <section className="min-h-[70vh] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {selectedDocument ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-8">
                <div className="min-w-0 flex-1">
                  <label htmlFor="document-title" className="sr-only">
                    Document title
                  </label>
                  <input
                    id="document-title"
                    className="w-full truncate bg-transparent text-xl font-semibold outline-none placeholder:text-slate-400 focus:ring-0"
                    value={selectedDocument.title}
                    placeholder="Untitled document"
                    onChange={(event) =>
                      scheduleDocumentSave({
                        ...selectedDocument,
                        title: event.target.value,
                      })
                    }
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    {isOwner ? "Owned by you" : "Shared with you"}
                    {" · "}
                    {saveStatus}
                  </p>
                </div>
                {isOwner && (
                  <div className="flex items-center gap-2">
                    <label htmlFor="share-email" className="sr-only">
                      Share with an account email
                    </label>
                    <input
                      id="share-email"
                      type="email"
                      placeholder="Collaborator email"
                      className="w-48 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      value={shareEmail}
                      onChange={(event) => setShareEmail(event.target.value)}
                    />
                    <button
                      type="button"
                      aria-label="Share document"
                      title="Share document"
                      disabled={busy || !shareEmail.trim()}
                      onClick={() => void handleShare()}
                      className="rounded-lg border border-slate-300 p-2 text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Share2 size={18} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              <DocumentEditor
                key={selectedDocument.id}
                documentId={selectedDocument.id}
                content={selectedDocument.content}
                onChange={(content) =>
                  scheduleDocumentSave({ ...selectedDocument, content })
                }
              />

              {isOwner && (
                <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500 sm:px-8">
                  {sharedUsers.length > 0
                    ? `Shared with ${sharedUsers
                        .map((user) => user.email)
                        .join(", ")}`
                    : "Only you can access this document until you share it."}
                  <span className="ml-2">
                    Collaborators must sign up with their email first.
                  </span>
                </div>
              )}
            </>
          ) : (
            <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
              <FileText
                size={38}
                className="text-slate-300"
                aria-hidden="true"
              />
              <h2 className="mt-4 text-lg font-semibold">
                {loadingDocuments ? "Loading your workspace..." : "No document selected"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Create a document or ask a collaborator to share one with you.
              </p>
            </div>
          )}
        </section>
      </div>

      {(errorMessage || notice) && (
        <div
          className={`fixed bottom-4 right-4 max-w-md rounded-xl border bg-white px-4 py-3 text-sm shadow-lg ${
            errorMessage
              ? "border-red-200 text-red-700"
              : "border-emerald-200 text-emerald-700"
          }`}
          role={errorMessage ? "alert" : "status"}
        >
          {errorMessage ?? notice}
        </div>
      )}
      <p className="mx-auto max-w-7xl px-5 pb-6 text-xs text-slate-500 sm:px-8">
        Documents are stored in Supabase. Row-level security limits access to
        their owners and invited collaborators.
      </p>
    </main>
  );
}

function DocumentList({
  title,
  documents,
  selectedId,
  onSelect,
}: {
  title: string;
  documents: DocumentRecord[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  if (documents.length === 0) {
    return null;
  }

  return (
    <section className="mb-5">
      <h3 className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </h3>
      <div className="space-y-1">
        {documents.map((document) => (
          <button
            type="button"
            key={document.id}
            onClick={() => onSelect(document.id)}
            className={`w-full rounded-lg px-3 py-3 text-left transition-colors ${
              selectedId === document.id
                ? "bg-blue-50 text-blue-900"
                : "text-slate-700 hover:bg-slate-50"
            }`}
          >
            <span className="block truncate text-sm font-medium">
              {document.title || "Untitled document"}
            </span>
            <span className="mt-1 block text-[11px] text-slate-500">
              Updated {new Date(document.updatedAt).toLocaleDateString()}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

function SupabaseSetup() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-10 text-slate-900">
      <section className="max-w-2xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <h1 className="text-2xl font-bold">Connect your Supabase project</h1>
        <p className="mt-3 text-slate-600">
          Add the project URL and a valid publishable key to{" "}
          <code>.env.local</code>, then restart the development server.
        </p>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-slate-900 p-4 text-sm text-slate-100">
          <code>
            NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co{"\n"}
            NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
          </code>
        </pre>
        <p className="mt-4 text-sm text-slate-500">
          Run every SQL migration in <code>supabase/migrations/</code> in
          filename order in your project’s SQL Editor. Never put a service-role
          key in client-side environment variables.
        </p>
      </section>
    </main>
  );
}

