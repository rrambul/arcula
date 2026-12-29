/** Where a browser without an install prompt keeps the install action. */
export type InstallSteps = "share" | "menu";

/** Before iOS 16.4 only Safari could add a web app to the Home Screen. */
function onlySafariInstalls(userAgent: string): boolean {
  const version = /\bOS (\d+)_(\d+)/.exec(userAgent);
  // An iPad that reports a Mac has no iOS version: take it as a recent one.
  if (!version) return false;
  const [major, minor] = [Number(version[1]), Number(version[2])];
  return major < 16 || (major === 16 && minor < 4);
}

/**
 * The manual steps to install in this browser: iOS browsers use Share > Add to
 * Home Screen, Firefox on Android its menu. Null where the browser sends
 * `beforeinstallprompt` (Chrome, Edge, Samsung Internet) or can't install.
 */
export function installSteps(userAgent: string, maxTouchPoints: number): InstallSteps | null {
  const ios =
    /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  if (ios) {
    const otherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent);
    return otherBrowser && onlySafariInstalls(userAgent) ? null : "share";
  }
  return /Android/.test(userAgent) && /Firefox\//.test(userAgent) ? "menu" : null;
}

/** True when the app already runs from the home screen. */
export function isStandalone(win: Window): boolean {
  const nav = win.navigator as Navigator & { standalone?: boolean };
  return win.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}
