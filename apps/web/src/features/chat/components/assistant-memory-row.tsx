"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { IconPencil as Pencil, IconTrash as Trash2 } from "@tabler/icons-react";
import type { AssistantMemory } from "@arcula/shared-types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useUpdateAssistantMemory } from "../api/use-assistant-memory";

/** One remembered fact: its kind, its text, and a way to correct or forget it. */
export function AssistantMemoryRow({
  memory,
  forgetting,
  onForget,
}: {
  memory: AssistantMemory;
  /** This row's forget request is running (only this row's buttons wait on it). */
  forgetting: boolean;
  onForget: (memory: AssistantMemory) => void;
}) {
  const t = useTranslations("chat.memory");
  const tc = useTranslations("common");
  const updateMutation = useUpdateAssistantMemory();
  const [draft, setDraft] = useState<string | null>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const editing = draft !== null;

  // Opening the editor moves focus into it, where the user is about to type.
  useEffect(() => {
    if (editing) fieldRef.current?.focus();
  }, [editing]);

  async function handleSave() {
    const content = draft?.trim() ?? "";
    if (content.length < 3) return;
    if (content === memory.content) {
      setDraft(null);
      return;
    }
    try {
      await updateMutation.mutateAsync({ id: memory.id, content });
    } catch {
      // The global mutation handler already showed the error. Keep the draft for a retry.
      return;
    }
    setDraft(null);
  }

  return (
    <li className="flex items-start gap-2 rounded-md border border-border px-3 py-2">
      <div className="min-w-0 flex-1 space-y-1">
        <Badge variant="secondary" className="text-xs">
          {t(`kind.${memory.kind}`)}
        </Badge>
        {draft === null ? (
          <p className="text-sm text-foreground">{memory.content}</p>
        ) : (
          <div className="space-y-2">
            <Textarea
              ref={fieldRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              aria-label={t("editLabel")}
              maxLength={300}
              rows={2}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setDraft(null)}>
                {tc("cancel")}
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => void handleSave()}
                disabled={updateMutation.isPending || draft.trim().length < 3}
              >
                {tc("save")}
              </Button>
            </div>
          </div>
        )}
      </div>
      {draft === null && (
        <div className="flex shrink-0 items-center">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("edit")}
            disabled={forgetting}
            onClick={() => setDraft(memory.content)}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("forget")}
            disabled={forgetting}
            onClick={() => onForget(memory)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      )}
    </li>
  );
}
