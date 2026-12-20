import { vi } from "vitest";
import { createClient } from "@/lib/supabase/client";

/** Points the globally mocked Supabase client at these auth methods. */
export function mockSupabaseAuth(auth: Record<string, ReturnType<typeof vi.fn>>) {
  vi.mocked(createClient).mockReturnValue({ auth } as never);
}
