import { createClient } from "@supabase/supabase-js";
import { secureSessionStorage } from "./secure-session-storage";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  // Surface misconfiguration early rather than failing deep in auth calls.
  console.warn(
    "[arcula] Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY — set them in apps/mobile/.env",
  );
}

export const supabase = createClient(url ?? "", anonKey ?? "", {
  auth: {
    // Device keychain / keystore, chunked to fit SecureStore's size limit.
    storage: secureSessionStorage,
    autoRefreshToken: true,
    persistSession: true,
    // Native apps get no window.location; AuthProvider consumes the incoming
    // deep link itself and exchanges the PKCE code for a session.
    detectSessionInUrl: false,
    flowType: "pkce",
  },
});
