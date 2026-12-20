"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * The signed-in user's id, read once from the Supabase session. `undefined`
 * until the session is known (or when nobody is signed in), so callers that
 * scope storage by user can simply skip reading and writing in the meantime.
 */
export function useCurrentUserId(): string | undefined {
  const [userId, setUserId] = useState<string | undefined>(undefined);

  useEffect(() => {
    let mounted = true;
    createClient()
      .auth.getSession()
      .then(({ data }) => {
        if (mounted) setUserId(data.session?.user.id ?? undefined);
      })
      .catch(() => {
        if (mounted) setUserId(undefined);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return userId;
}
