"use client";

import { Suspense, useEffect } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { initAnalytics, capturePageview, identifyUser, resetAnalytics } from "@/lib/analytics";

export function AnalyticsProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    initAnalytics();

    const supabase = createClient();
    let mounted = true;

    // The stored session is enough to name the user to analytics; it needs no
    // round trip to the Auth server.
    void supabase.auth.getSession().then(({ data }) => {
      if (mounted && data.session) {
        identifyUser(data.session.user.id);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session?.user) {
        identifyUser(session.user.id);
      } else if (event === "SIGNED_OUT") {
        resetAnalytics();
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return (
    <>
      {children}
      <Suspense fallback={null}>
        <PageviewTracker />
      </Suspense>
    </>
  );
}

function PageviewTracker() {
  const pathname = usePathname();

  // Pathname only — the query string (e.g. a deep-linked question) stays out
  // of analytics.
  useEffect(() => {
    if (!pathname) return;
    capturePageview(pathname);
  }, [pathname]);

  return null;
}
