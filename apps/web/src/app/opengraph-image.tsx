import { ImageResponse } from "next/og";

// Brand-matched social share card (WhatsApp / X / LinkedIn / Slack previews).
// Applies to every route as the default og:image (and twitter:image).
export const alt = "Arcula — Suas finanças, com um copiloto de IA";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 80,
        backgroundColor: "#047857",
        backgroundImage: "linear-gradient(135deg, #047857 0%, #064e3b 100%)",
        color: "#ffffff",
        fontFamily: "sans-serif",
      }}
    >
      {/* Wordmark */}
      <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
        <svg width="72" height="72" viewBox="0 0 32 32">
          <circle cx="16" cy="16" r="16" fill="#10b981" />
          <circle cx="16" cy="16" r="12.5" fill="none" stroke="#ffffff" strokeOpacity="0.25" />
          <polyline
            points="8.5,20.5 13.5,15.5 18.5,18 23,10.8"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="23" cy="10.8" r="2.6" fill="#6ee7b7" />
        </svg>
        <div style={{ fontSize: 46, fontWeight: 700, letterSpacing: -1 }}>Arcula</div>
      </div>

      {/* Headline */}
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontSize: 78,
            fontWeight: 700,
            lineHeight: 1.08,
            letterSpacing: -2,
          }}
        >
          <div style={{ display: "flex" }}>Todo o seu dinheiro,</div>
          <div style={{ display: "flex", color: "#6ee7b7" }}>em foco.</div>
        </div>
        <div style={{ display: "flex", fontSize: 32, color: "#d1fae5", maxWidth: 880 }}>
          Finanças pessoais com um copiloto de IA — feito para o Brasil.
        </div>
      </div>

      {/* Feature chips */}
      <div style={{ display: "flex", gap: 16 }}>
        {["Controle", "Investimentos · CDI", "Metas & Orçamentos", "Copiloto de IA"].map(
          (label) => (
            <div
              key={label}
              style={{
                display: "flex",
                fontSize: 26,
                padding: "10px 22px",
                borderRadius: 999,
                backgroundColor: "rgba(255,255,255,0.14)",
                border: "1px solid rgba(255,255,255,0.22)",
              }}
            >
              {label}
            </div>
          ),
        )}
      </div>
    </div>,
    { ...size },
  );
}
