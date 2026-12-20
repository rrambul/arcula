/** Safari on iPhone and iPad, where installing is "Share > Add to Home Screen". */
export function isIosSafari(userAgent: string, maxTouchPoints: number): boolean {
  const ios =
    /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  // Other iOS browsers can't install a web app: only Safari offers the button.
  const otherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent);
  return ios && !otherBrowser;
}

/** True when the app already runs from the home screen. */
export function isStandalone(win: Window): boolean {
  const nav = win.navigator as Navigator & { standalone?: boolean };
  return win.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}
