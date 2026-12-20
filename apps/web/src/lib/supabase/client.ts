import { createBrowserClient } from "@supabase/ssr";
import { supabaseConfig } from "./env";

export function createClient() {
  const { url, anonKey } = supabaseConfig();
  return createBrowserClient(url, anonKey);
}
