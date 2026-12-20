import type { PostHog } from "posthog-js";

/** Shared with the cookie-consent banner. */
export const COOKIE_CONSENT_KEY = "arcula-cookie-consent";

let enabled = false;
let client: PostHog | null = null;
/** Calls made while the PostHog bundle is still loading, replayed in order once it arrives. */
let pending: Array<(posthog: PostHog) => void> = [];

export function isAnalyticsEnabled() {
  return enabled;
}

function withPostHog(call: (posthog: PostHog) => void) {
  if (!enabled) return;
  if (client) call(client);
  else pending.push(call);
}

/**
 * Initialize PostHog once, client-side. No-ops when NEXT_PUBLIC_POSTHOG_KEY is
 * unset, so analytics ships dormant and activates only when the key is provided.
 * Privacy-first: opted out by default (opts in on cookie consent), identified-
 * only profiles, no autocapture, no session recording, respects Do-Not-Track.
 *
 * PostHog is imported on demand: it is about 125 kB gzipped, no page needs it to
 * render, and without a key it is never downloaded at all.
 */
export function initAnalytics() {
  if (enabled || typeof window === "undefined") return;
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key) return;
  enabled = true;

  import("posthog-js").then(
    ({ default: posthog }) => {
      posthog.init(key, {
        api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
        person_profiles: "identified_only",
        capture_pageview: false, // sent manually on route change
        capture_pageleave: true,
        autocapture: false,
        disable_session_recording: true,
        respect_dnt: true,
        opt_out_capturing_by_default: true,
      });

      // Honor consent from a previous visit.
      try {
        if (localStorage.getItem(COOKIE_CONSENT_KEY)) posthog.opt_in_capturing();
      } catch {
        // localStorage unavailable — stay opted out.
      }

      client = posthog;
      const queued = pending;
      pending = [];
      queued.forEach((call) => call(posthog));
    },
    () => {
      // The bundle did not load (offline, blocked by an extension): stay dormant.
      enabled = false;
      pending = [];
    },
  );
}

/** Called when the user accepts the cookie notice. */
export function grantAnalyticsConsent() {
  withPostHog((posthog) => posthog.opt_in_capturing());
}

export function track(event: string, props?: Record<string, unknown>) {
  withPostHog((posthog) => posthog.capture(event, props));
}

/** Identify by id only — no email or other PII leaves the app. */
export function identifyUser(id: string) {
  withPostHog((posthog) => posthog.identify(id));
}

export function resetAnalytics() {
  withPostHog((posthog) => posthog.reset());
}

/**
 * Manual pageview on route change. Takes the pathname only: query strings can
 * carry user input (`/chat?ask=…`) and never reach analytics.
 */
export function capturePageview(pathname: string) {
  const path = pathname.split(/[?#]/)[0] ?? pathname;
  withPostHog((posthog) =>
    posthog.capture("$pageview", {
      $current_url: `${window.location.origin}${path}`,
      $pathname: path,
    }),
  );
}
