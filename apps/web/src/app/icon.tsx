import { ImageResponse } from "next/og";
import { brandIconDataUri } from "@/lib/brand-icon";

// Favicons as PNG, one per pixel drawing. An SVG favicon would be scaled by
// the browser, and the 16 px drawing only stays crisp at 16 and 32 px.
export function generateImageMetadata() {
  return [
    { id: "16", size: { width: 16, height: 16 }, contentType: "image/png" },
    { id: "32", size: { width: 32, height: 32 }, contentType: "image/png" },
  ];
}

export default function Icon({ id }: { id: string }) {
  const px = id === "16" ? 16 : 32;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders with Satori, which takes a plain <img>, not next/image */}
      <img width={px} height={px} src={brandIconDataUri(px, px / 5)} alt="Arcula" />
    </div>,
    { width: px, height: px },
  );
}
