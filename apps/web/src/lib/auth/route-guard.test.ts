import { describe, it, expect } from "vitest";
import { decideRoute } from "./route-guard";

const signedOut = (pathname: string, needsSetup = false) =>
  decideRoute({ pathname, hasSession: false, needsSetup });
const signedIn = (pathname: string) =>
  decideRoute({ pathname, hasSession: true, needsSetup: false });

describe("decideRoute", () => {
  it("lets assets and the offline page through for anyone", () => {
    for (const path of [
      "/sw.js",
      "/manifest.webmanifest",
      "/offline",
      "/pwa-icon/192",
      "/icon/16",
      "/robots.txt",
    ]) {
      expect(signedOut(path)).toEqual({ kind: "next" });
      expect(signedOut(path, true)).toEqual({ kind: "next" });
    }
  });

  it("sends a signed-out visitor to /login, but lets the sign-in pages through", () => {
    expect(signedOut("/")).toEqual({ kind: "redirect", to: "/login" });
    expect(signedOut("/transactions")).toEqual({ kind: "redirect", to: "/login" });
    for (const path of ["/login", "/signup", "/forgot-password", "/invite/abc"]) {
      expect(signedOut(path)).toEqual({ kind: "next" });
    }
  });

  it("sends everyone to /setup on a new install, and nobody there afterwards", () => {
    expect(signedOut("/", true)).toEqual({ kind: "redirect", to: "/setup" });
    expect(signedOut("/login", true)).toEqual({ kind: "redirect", to: "/setup" });
    expect(signedOut("/setup", true)).toEqual({ kind: "next" });
    expect(signedOut("/setup")).toEqual({ kind: "redirect", to: "/login" });
  });

  it("sends a signed-in visitor away from the sign-in pages and setup", () => {
    for (const path of ["/login", "/signup", "/forgot-password", "/invite/abc", "/setup"]) {
      expect(signedIn(path)).toEqual({ kind: "redirect", to: "/" });
    }
    expect(signedIn("/")).toEqual({ kind: "next" });
    expect(signedIn("/settings")).toEqual({ kind: "next" });
  });

  it("lets a reset link through either way", () => {
    expect(signedIn("/update-password")).toEqual({ kind: "next" });
    expect(signedOut("/update-password")).toEqual({ kind: "next" });
  });

  it("does not treat a longer path as a prefix match", () => {
    expect(signedOut("/loginx")).toEqual({ kind: "redirect", to: "/login" });
  });
});
