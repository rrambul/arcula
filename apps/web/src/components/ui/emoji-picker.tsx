"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { IconMoodSmile as Smiley } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

/** Curated, finance-friendly emoji set — covers the common category/budget icons. */
const EMOJIS = [
  "💰",
  "💵",
  "💸",
  "🪙",
  "💳",
  "🏦",
  "📈",
  "📉",
  "🏠",
  "🏡",
  "💡",
  "🔌",
  "🚿",
  "🔥",
  "📶",
  "📱",
  "🍔",
  "🍕",
  "🍜",
  "☕",
  "🍺",
  "🍷",
  "🛒",
  "🥗",
  "🚗",
  "⛽",
  "🚌",
  "🚇",
  "🚕",
  "✈️",
  "🚲",
  "🅿️",
  "🛍️",
  "👕",
  "👟",
  "👜",
  "💄",
  "🎁",
  "📦",
  "🧴",
  "💊",
  "🏥",
  "🩺",
  "🦷",
  "🧘",
  "🏋️",
  "💉",
  "🩹",
  "🎮",
  "🎬",
  "🎵",
  "🎉",
  "🎨",
  "📚",
  "🍿",
  "🎟️",
  "🏝️",
  "🧳",
  "🗺️",
  "🏨",
  "🐶",
  "🐱",
  "🎓",
  "💼",
];

interface Props {
  value?: string | null;
  onChange: (value: string | null) => void;
  /** id for the trigger button, so a sibling <Label htmlFor> associates with it */
  id?: string;
}

export function EmojiPicker({ value, onChange, id }: Props) {
  const t = useTranslations("emojiPicker");
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          id={id}
          onClick={() => setOpen((o) => !o)}
          aria-label={t("label")}
          aria-expanded={open}
          className="flex h-10 w-14 shrink-0 items-center justify-center rounded-md border border-border bg-background text-xl ring-offset-background transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          {value ? value : <Smiley className="h-5 w-5 text-muted-foreground" />}
        </button>
        {value ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            {t("clear")}
          </button>
        ) : (
          <span className="text-sm text-muted-foreground">{t("none")}</span>
        )}
      </div>

      {open && (
        <div className="rounded-md border border-border bg-card p-2">
          <div className="grid max-h-44 grid-cols-8 gap-1 overflow-y-auto">
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                aria-label={emoji}
                onClick={() => {
                  onChange(emoji);
                  setOpen(false);
                }}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded text-lg transition-colors hover:bg-accent",
                  value === emoji && "bg-accent ring-1 ring-ring",
                )}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
