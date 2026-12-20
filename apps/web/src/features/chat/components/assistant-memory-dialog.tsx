"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconBrain as Brain, IconPlus as Plus } from "@tabler/icons-react";
import type { AssistantMemory } from "@arcula/shared-types";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useAssistantMemories,
  useCreateAssistantMemory,
  useDeleteAssistantMemory,
  type AssistantMemoryKind,
} from "../api/use-assistant-memory";
import { AssistantMemoryRow } from "./assistant-memory-row";

const KINDS: AssistantMemoryKind[] = ["GOAL", "PREFERENCE", "FACT", "CONSTRAINT"];

interface AssistantMemoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Lets the user see everything the assistant remembers about them, add a fact by
 * hand, and forget any of it. Memories are what the assistant carries between
 * conversations, so this doubles as the privacy control for that.
 */
export function AssistantMemoryDialog({ open, onOpenChange }: AssistantMemoryDialogProps) {
  const t = useTranslations("chat.memory");
  const tc = useTranslations("common");
  const { data: memories, isLoading } = useAssistantMemories();
  const createMutation = useCreateAssistantMemory();
  const deleteMutation = useDeleteAssistantMemory();
  const [kind, setKind] = useState<AssistantMemoryKind>("GOAL");
  const [content, setContent] = useState("");
  // Which memory is being forgotten: only its row waits, the others stay usable.
  const [forgettingId, setForgettingId] = useState<string | null>(null);

  async function handleAdd() {
    const text = content.trim();
    if (text.length < 3) return;
    try {
      await createMutation.mutateAsync({ kind, content: text });
    } catch {
      // The global mutation handler already showed the error. Keep the text so the user can retry.
      return;
    }
    setContent("");
    toast.success(t("added"));
  }

  async function handleDelete(memory: AssistantMemory) {
    setForgettingId(memory.id);
    try {
      await deleteMutation.mutateAsync(memory.id);
    } catch {
      // The global mutation handler already showed the error.
      return;
    } finally {
      setForgettingId(null);
    }
    // Forgetting is one tap, so it can be undone: the fact is written back.
    toast.success(t("forgotten"), {
      action: {
        label: tc("undo"),
        onClick: () => createMutation.mutate({ kind: memory.kind, content: memory.content }),
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5" />
            {t("title")}
          </DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {isLoading && (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          )}

          {!isLoading && memories?.length === 0 && (
            <p className="rounded-md border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
              {t("empty")}
            </p>
          )}

          {!isLoading && memories && memories.length > 0 && (
            <ul className="space-y-2">
              {memories.map((memory) => (
                <AssistantMemoryRow
                  key={memory.id}
                  memory={memory}
                  forgetting={forgettingId === memory.id}
                  onForget={(m) => void handleDelete(m)}
                />
              ))}
            </ul>
          )}

          <div className="space-y-2 border-t border-border pt-4">
            <p className="text-sm font-medium text-foreground">{t("addTitle")}</p>
            <Select
              value={kind}
              aria-label={t("kindLabel")}
              onChange={(e) => setKind(e.target.value as AssistantMemoryKind)}
            >
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(`kind.${k}`)}
                </option>
              ))}
            </Select>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={t("addPlaceholder")}
              aria-label={t("addTitle")}
              maxLength={300}
              rows={2}
            />
            <Button
              type="button"
              onClick={handleAdd}
              disabled={createMutation.isPending || content.trim().length < 3}
              className="w-full"
            >
              <Plus className="mr-2 h-4 w-4" />
              {t("add")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
