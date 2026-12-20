import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseConfig } from "./env";

interface CookieToSet {
  name: string;
  value: string;
  options?: Record<string, unknown>;
}

export async function createClient() {
  const cookieStore = await cookies();
  const { url, anonKey } = supabaseConfig();

  // eslint-disable-next-line @typescript-eslint/no-deprecated -- we pass getAll/setAll; @supabase/ssr 0.6.1 types `options` from a supabase-js path 2.119 no longer ships, so it resolves to `any` and matches the deprecated get/set overload
  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // The `setAll` method is called from a Server Component.
          // This can be ignored if middleware refreshes sessions.
        }
      },
    },
  });
}
