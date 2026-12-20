/**
 * The Arcula app-icon tile, shared by every installable surface: the favicon
 * (`app/icon.svg`), the iOS home-screen icon (`app/apple-icon.tsx`) and the PWA
 * install icons (`app/pwa-icon/[size]`).
 *
 * The gradient runs edge to edge on purpose. An earlier version centred the
 * round logo mark on an off-white tile, which read as an eyeball on a home
 * screen — white sclera, green iris, a ring for the limbus and a pale dot for
 * the glint — and left a white box behind the icon on every platform that
 * doesn't mask it. Full bleed plus no concentric ring reads as what it is: a
 * rising line on a coin-green tile.
 *
 * The mark stays inside the middle ~54% of the tile so Android's maskable crop
 * (a circle 80% of the width) never clips it.
 */
export function brandIconSvg(cornerRadius = 0): string {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none">',
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">',
    '<stop offset="0" stop-color="#10b981"/><stop offset="1" stop-color="#047857"/>',
    "</linearGradient></defs>",
    `<rect width="32" height="32" rx="${cornerRadius}" fill="url(#g)"/>`,
    '<polyline points="9.2,20.3 13.5,16 17.3,18.6 22.8,11.3" fill="none" stroke="#ffffff"',
    ' stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    '<circle cx="22.8" cy="11.3" r="2.3" fill="#a7f3d0"/>',
    "</svg>",
  ].join("");
}

/** Same tile as a base64 data URI, for `next/og` which only takes `<img src>`. */
export function brandIconDataUri(cornerRadius = 0): string {
  return `data:image/svg+xml;base64,${Buffer.from(brandIconSvg(cornerRadius)).toString("base64")}`;
}
