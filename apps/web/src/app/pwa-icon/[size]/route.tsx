import { ImageResponse } from "next/og";
import { brandIconDataUri, brandMonochromeDataUri } from "@/lib/brand-icon";

export const dynamicParams = false;

export function generateStaticParams() {
  return [{ size: "192" }, { size: "512" }, { size: "monochrome" }];
}

// PWA install icons (192 / 512), served for both the `any` and `maskable`
// purposes, plus the white-on-transparent `monochrome` icon Android tints for
// themed icons. The tile is full bleed so the maskable crop has ink to eat
// into rather than a white margin; the chest sits well inside the safe zone
// (see lib/brand-icon.ts).
export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size: sizeStr } = await params;
  const monochrome = sizeStr === "monochrome";
  const size = sizeStr === "192" ? 192 : 512;
  const src = monochrome ? brandMonochromeDataUri(size) : brandIconDataUri(size);

  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders with Satori, which takes a plain <img>, not next/image */}
      <img width={size} height={size} src={src} alt="Arcula" />
    </div>,
    { width: size, height: size },
  );
}
