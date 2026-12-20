import { useId } from "react";
import { cn } from "@/lib/utils";

type Expression = "idle" | "thinking" | "happy";

interface AssistantAvatarProps {
  /** Facial expression of the Arcula coin mascot. */
  expression?: Expression;
  /** Rendered width/height in px. */
  size?: number;
  className?: string;
  /**
   * Accessible name. When provided, the SVG is an image (role="img") with this
   * title/aria-label. When omitted, the SVG is decorative (aria-hidden) — use
   * this when "Arcula" is already visible as text next to it.
   */
  title?: string;
}

// Deep brown used for the face features; warm and legible on the gold coin.
const FACE = "#5C3A0E";

/**
 * Arcula — the friendly gold-coin mascot for the AI assistant. A hand-authored
 * inline SVG (no dependencies). The face fills the coin: big catchlight eyes,
 * rosy cheeks and a soft smile. Reads as gold on light and dark backgrounds and
 * stays legible from ~24px to 96px.
 *
 * The "thinking" variant gently bobs and its thought-bubble pulses, but only
 * under `motion-safe:` — it is fully static when the user prefers reduced motion.
 */
export function AssistantAvatar({
  expression = "idle",
  size = 40,
  className,
  title,
}: AssistantAvatarProps) {
  // Unique suffix so gradient ids never collide when several render together.
  const uid = useId().replace(/:/g, "");
  const coinGrad = `arcula-coin-${uid}`;
  const glossGrad = `arcula-gloss-${uid}`;

  const decorative = title == null;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : title}
    >
      {title != null && <title>{title}</title>}

      <defs>
        <radialGradient id={coinGrad} cx="0.36" cy="0.3" r="0.95">
          <stop offset="0%" stopColor="#FFF3CC" />
          <stop offset="40%" stopColor="#F2C44C" />
          <stop offset="82%" stopColor="#DC9E2A" />
          <stop offset="100%" stopColor="#B97E18" />
        </radialGradient>
        <linearGradient id={glossGrad} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* The coin: gold disc, deep-amber rim, ridged inner edge, top-left gloss. */}
      <circle
        cx="24"
        cy="24"
        r="22"
        fill={`url(#${coinGrad})`}
        stroke="#9A6410"
        strokeWidth="1.3"
      />
      <circle
        cx="24"
        cy="24"
        r="18.6"
        fill="none"
        stroke="#FBE6A6"
        strokeWidth="1.1"
        opacity="0.5"
      />
      <circle
        cx="24"
        cy="24"
        r="18.6"
        fill="none"
        stroke="#A06A14"
        strokeWidth="0.7"
        opacity="0.45"
        strokeDasharray="0.2 2.4"
        strokeLinecap="round"
      />
      <ellipse
        cx="17.5"
        cy="13.5"
        rx="8.5"
        ry="5.5"
        fill={`url(#${glossGrad})`}
        transform="rotate(-32 17.5 13.5)"
      />
      <path
        d="M9 18 A18 18 0 0 1 22 7"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity="0.45"
      />

      {/* Face — fills the coin; varies by expression. */}
      {expression === "idle" && (
        <>
          {/* rosy cheeks */}
          <ellipse cx="12.2" cy="27.2" rx="3.1" ry="2.23" fill="#F18A5E" opacity="0.55" />
          <ellipse cx="35.8" cy="27.2" rx="3.1" ry="2.23" fill="#F18A5E" opacity="0.55" />
          {/* big catchlight eyes */}
          <ellipse cx="17" cy="21" rx="3.5" ry="4.2" fill={FACE} />
          <circle cx="15.53" cy="19.24" r="1.47" fill="#fff" />
          <circle cx="18.05" cy="22.6" r="0.7" fill="#fff" opacity="0.9" />
          <ellipse cx="31" cy="21" rx="3.5" ry="4.2" fill={FACE} />
          <circle cx="29.53" cy="19.24" r="1.47" fill="#fff" />
          <circle cx="32.05" cy="22.6" r="0.7" fill="#fff" opacity="0.9" />
          {/* soft smile */}
          <path
            d="M18.6 28.5 Q24 33.3 29.4 28.5"
            fill="none"
            stroke={FACE}
            strokeWidth="2.31"
            strokeLinecap="round"
          />
        </>
      )}

      {expression === "happy" && (
        <>
          <ellipse cx="12.2" cy="27.2" rx="3.1" ry="2.23" fill="#F18A5E" opacity="0.55" />
          <ellipse cx="35.8" cy="27.2" rx="3.1" ry="2.23" fill="#F18A5E" opacity="0.55" />
          {/* happy closed-arc eyes */}
          <path
            d="M13.5 21.4 Q17 16.98 20.5 21.4"
            fill="none"
            stroke={FACE}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M27.5 21.4 Q31 16.98 34.5 21.4"
            fill="none"
            stroke={FACE}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          {/* open smile + tongue */}
          <path d="M18.6 28.5 Q24 35.46 29.4 28.5 Q24 31.14 18.6 28.5 Z" fill={FACE} />
          <path d="M21.3 32.58 Q24 34.5 26.7 32.58 Q24 33.3 21.3 32.58 Z" fill="#F5818B" />
        </>
      )}

      {expression === "thinking" && (
        <>
          {/* thought bubble (top-right) */}
          <circle cx="33.5" cy="11" r="1.1" fill="#fff" stroke="#C98A2A" strokeWidth="0.4" />
          <circle cx="37" cy="8" r="1.7" fill="#fff" stroke="#C98A2A" strokeWidth="0.4" />
          <rect
            x="38"
            y="2.5"
            width="9.2"
            height="6"
            rx="3"
            fill="#fff"
            stroke="#C98A2A"
            strokeWidth="0.5"
          />
          <circle
            cx="40.4"
            cy="5.5"
            r="0.7"
            fill="#7A4E12"
            className="motion-safe:[animation:arcula-dot_1.4s_ease-in-out_infinite]"
          />
          <circle
            cx="42.6"
            cy="5.5"
            r="0.7"
            fill="#7A4E12"
            className="motion-safe:[animation:arcula-dot_1.4s_ease-in-out_0.2s_infinite]"
          />
          <circle
            cx="44.8"
            cy="5.5"
            r="0.7"
            fill="#7A4E12"
            className="motion-safe:[animation:arcula-dot_1.4s_ease-in-out_0.4s_infinite]"
          />
          {/* her friendly face (same as idle) gently bobs while the balloon floats */}
          <g className="motion-safe:[animation:arcula-bob_2.6s_ease-in-out_infinite]">
            <ellipse cx="12.2" cy="27.2" rx="3.1" ry="2.23" fill="#F18A5E" opacity="0.55" />
            <ellipse cx="35.8" cy="27.2" rx="3.1" ry="2.23" fill="#F18A5E" opacity="0.55" />
            <ellipse cx="17" cy="21" rx="3.5" ry="4.2" fill={FACE} />
            <circle cx="15.53" cy="19.24" r="1.47" fill="#fff" />
            <circle cx="18.05" cy="22.6" r="0.7" fill="#fff" opacity="0.9" />
            <ellipse cx="31" cy="21" rx="3.5" ry="4.2" fill={FACE} />
            <circle cx="29.53" cy="19.24" r="1.47" fill="#fff" />
            <circle cx="32.05" cy="22.6" r="0.7" fill="#fff" opacity="0.9" />
            <path
              d="M18.6 28.5 Q24 33.3 29.4 28.5"
              fill="none"
              stroke={FACE}
              strokeWidth="2.31"
              strokeLinecap="round"
            />
          </g>
        </>
      )}

      <style>{`
        @keyframes arcula-bob {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-1px); }
        }
        @keyframes arcula-dot {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 1; }
        }
      `}</style>
    </svg>
  );
}
