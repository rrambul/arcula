"use client";

import { forwardRef, useEffect, useId, useImperativeHandle, useRef } from "react";
import { useTranslations } from "next-intl";
import { IconSend as Send } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

/** Five lines of text-sm (20px), the 10px padding and the 1px border on each side: taller scrolls inside. */
const MAX_HEIGHT_PX = 5 * 20 + 2 * 10 + 2;

interface ChatComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  /** A request is running: the text stays editable, only sending waits. */
  pending: boolean;
}

/**
 * The question field under the conversation. It grows with the text up to
 * five lines; Enter sends and Shift+Enter starts a new line. It is never
 * disabled while the assistant thinks, so focus stays in it and the next
 * question can be typed meanwhile.
 */
export const ChatComposer = forwardRef<HTMLTextAreaElement, ChatComposerProps>(
  function ChatComposer({ value, onChange, onSubmit, pending }, ref) {
    const t = useTranslations("chat");
    const hintId = useId();
    const fieldRef = useRef<HTMLTextAreaElement>(null);
    useImperativeHandle(ref, () => fieldRef.current as HTMLTextAreaElement);

    // Fit the height to the text, so a long question wraps where it can be read.
    useEffect(() => {
      const field = fieldRef.current;
      if (!field) return;
      field.style.height = "auto";
      field.style.height = `${Math.min(field.scrollHeight + 2, MAX_HEIGHT_PX)}px`;
    }, [value]);

    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="flex items-end gap-2"
      >
        <Textarea
          ref={fieldRef}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends; Shift+Enter (or Enter while an IME is composing) types.
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            onSubmit();
          }}
          placeholder={t("placeholder")}
          aria-label={t("placeholder")}
          aria-describedby={hintId}
          className="max-h-[122px] min-h-10 resize-none overflow-y-auto py-2.5"
        />
        <span id={hintId} className="sr-only">
          {t("composerHint")}
        </span>
        <Button
          type="submit"
          size="icon"
          className="h-10 w-10 shrink-0"
          disabled={pending || !value.trim()}
          aria-label={t("send")}
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>
    );
  },
);
