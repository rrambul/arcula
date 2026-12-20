"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * The signed-in user's email, or null until it is read (or when there is no
 * session). Read from the stored session: it is only shown, so it needs no
 * server check.
 */
export function useAccountEmail(): string | null {
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    Promise.resolve()
      .then(() => createClient().auth.getSession())
      .then(({ data }) => live && setEmail(data.session?.user.email ?? null))
      .catch(() => live && setEmail(null));
    return () => {
      live = false;
    };
  }, []);
  return email;
}
