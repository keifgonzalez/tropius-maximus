/**
 * Browser Supabase client (anon key). RLS requires an authenticated session
 * (e.g. anonymous sign-in — see supabaseAuthBootstrap.js).
 */
import { createClient } from "@supabase/supabase-js";
import { accountCache } from "./accountCache.js";
import { createAccountBoundClient } from "./accountBoundClient.js";

let _client = null;
const accountClients = new WeakMap();

export function getAccountSupabase(scope = accountCache.capture()) {
  scope.assertCurrent();
  if (!accountClients.has(scope)) {
    accountClients.set(scope, createAccountBoundClient({
      url: import.meta.env.VITE_SUPABASE_URL,
      key: import.meta.env.VITE_SUPABASE_ANON_KEY,
      auth: getSupabase().auth,
      scope,
    }));
  }
  return accountClients.get(scope);
}

export function isSupabaseConfigured() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  return Boolean(url && key && url !== "https://your-project-id.supabase.co");
}

export function assertSupabaseConfigured() {
  if (!isSupabaseConfigured()) {
    throw new Error(
      "Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Copy .env.example to .env.local."
    );
  }
}

/** @returns {import("@supabase/supabase-js").SupabaseClient} */
export function getSupabase() {
  assertSupabaseConfigured();
  if (!_client) {
    _client = createClient(
      import.meta.env.VITE_SUPABASE_URL,
      import.meta.env.VITE_SUPABASE_ANON_KEY,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          // implicit: magic links are requested from the Edge Function (no PKCE verifier in this browser).
          // PKCE would require opening the email link in the same browser/tab that clicked "Send magic link".
          flowType: "implicit",
          detectSessionInUrl: true,
        },
      }
    );
  }
  return _client;
}
