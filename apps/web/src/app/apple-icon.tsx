import { ImageResponse } from "next/og";
import { brandIconDataUri } from "@/lib/brand-icon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Arcula home-screen icon. The tile bleeds to the edge — iOS applies its own
// rounded mask, and anything narrower would show as a white box behind the art.
export default function AppleIcon() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders with Satori, which takes a plain <img>, not next/image */}
      <img
        width={size.width}
        height={size.height}
        src={brandIconDataUri(size.width)}
        alt="Arcula"
      />
    </div>,
    { ...size },
  );
}
