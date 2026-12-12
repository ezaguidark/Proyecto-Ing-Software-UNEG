import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseConfig } from "./env";

/** Creates a Supabase client for Client Components (browser). */
export function createClient() {
  const { url, publishableKey } = getSupabaseConfig();
  return createBrowserClient(url, publishableKey);
}
