import "server-only";
import { createClient } from "@supabase/supabase-js";

let client;

export function getSupabaseClient() {
  if (client) return client;

  const url = process.env.SUPABASE_URL?.trim();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  const missing = [
    !url && "SUPABASE_URL",
    !secretKey && "SUPABASE_SECRET_KEY",
  ].filter(Boolean);
  if (missing.length) {
    throw new Error(`Missing Supabase server environment variables: ${missing.join(", ")}.`);
  }

  try {
    client = createClient(url, secretKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        fetch: (input, options) => fetch(input, { ...options, cache: "no-store" }),
      },
    });
  } catch {
    throw new Error("Could not initialize Supabase. Check the server environment configuration.");
  }

  return client;
}
