/**
 * Keeps query strings out of Sentry. URLs are reported with their path only,
 * so a deep link like `/chat?ask=how much do I owe` or a `?token=` never lands
 * in an error report or its breadcrumbs.
 */

export function stripQueryString(url: string): string {
  const cut = url.search(/[?#]/);
  return cut === -1 ? url : url.slice(0, cut);
}

interface ScrubbableEvent {
  request?: { url?: string };
  breadcrumbs?: Array<{ data?: Record<string, unknown> }>;
}

/** `beforeSend` hook: strips query strings from the request URL and breadcrumb URLs. */
export function scrubSentryEvent<E extends ScrubbableEvent>(event: E): E {
  if (event.request?.url) {
    event.request.url = stripQueryString(event.request.url);
  }
  for (const crumb of event.breadcrumbs ?? []) {
    const data = crumb.data;
    if (!data) continue;
    for (const field of ["url", "from", "to"]) {
      const value = data[field];
      if (typeof value === "string") data[field] = stripQueryString(value);
    }
  }
  return event;
}
