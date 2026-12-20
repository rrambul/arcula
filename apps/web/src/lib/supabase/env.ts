/**
 * The Supabase project URL and anon key. Each `process.env.NEXT_PUBLIC_*` is
 * written out in full so Next inlines it into the browser bundle. Missing values
 * throw here, as @supabase/ssr itself would on the first client it creates.
 */
export function supabaseConfig(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set.");
  }
  return { url, anonKey };
}
