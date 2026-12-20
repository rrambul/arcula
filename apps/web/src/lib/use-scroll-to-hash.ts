"use client";

import { useEffect, useRef } from "react";

/**
 * Scrolls to the element the URL's hash names once `ready` turns true. A link
 * from another page (the dashboard's "/budget-groups#budget-<id>") lands
 * before the page has loaded its data, when the element does not exist yet,
 * so the browser's own jump finds nothing. Runs once per page view.
 */
export function useScrollToHash(ready: boolean) {
  const done = useRef(false);
  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [ready]);
}
