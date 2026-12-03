const MIGRATIONS_PATH = "supabase/migrations/";

export function getSupabaseErrorMessage(error: unknown): string {
  let message: string | null = null;
  let code: string | null = null;

  if (error instanceof Error) {
    message = error.message;
    if ("code" in error && typeof error.code === "string") {
      code = error.code;
    }
  } else if (typeof error === "object" && error !== null) {
    if ("message" in error && typeof error.message === "string") {
      message = error.message;
    }
    if ("code" in error && typeof error.code === "string") {
      code = error.code;
    }
  }

  if (
    code === "PGRST202" ||
    code === "PGRST205" ||
    message?.includes("schema cache")
  ) {
    return `The Collaborative Docs database setup is missing or out of date. Run every SQL file in ${MIGRATIONS_PATH} in filename order in the Supabase SQL Editor.`;
  }
  if (
    code === "42501" ||
    message?.includes("row-level security") ||
    message?.includes("permission denied")
  ) {
    const details = message ? ` Supabase reported: ${message}` : "";
    return `Supabase denied this request.${details} Confirm the app is connected to the project where the RLS migrations were applied, then sign out and back in.`;
  }
  if (
    code === "23503" ||
    message?.includes("profiles") ||
    message?.includes("foreign key constraint")
  ) {
    return "The signed-in account may not have a public.profiles row. Run the profile backfill migration, then sign out and back in.";
  }
  if (message) {
    return message;
  }
  return "The request failed. Check your connection and Supabase project settings.";
}
