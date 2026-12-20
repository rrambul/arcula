"use client";

import { useEffect, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { IconMessageDots, IconLifebuoy, IconBug, IconSendFilled } from "@tabler/icons-react";
import { FeedbackType } from "@arcula/shared-types";
import { createFeedbackSchema, type CreateFeedbackInput } from "@arcula/shared-validators";
import { APP_VERSION } from "@/lib/app-version";
import { useSubmitFeedback } from "../api/use-feedback";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const TYPES = [
  { value: FeedbackType.FEEDBACK, Icon: IconMessageDots, labelKey: "typeFeedback" },
  { value: FeedbackType.SUPPORT, Icon: IconLifebuoy, labelKey: "typeSupport" },
  { value: FeedbackType.BUG, Icon: IconBug, labelKey: "typeBug" },
] as const;

export function FeedbackDialog({ open, onOpenChange }: Props) {
  const t = useTranslations("feedback");
  const tc = useTranslations("common");
  const submit = useSubmitFeedback();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CreateFeedbackInput>({
    resolver: zodResolver(createFeedbackSchema),
    defaultValues: { type: FeedbackType.FEEDBACK, message: "" },
  });

  useEffect(() => {
    if (open) reset({ type: FeedbackType.FEEDBACK, message: "" });
  }, [open, reset]);

  const selectedType = watch("type");

  /** Arrow keys move the choice, as native radio buttons do; only the chosen one is a tab stop. */
  function handleTypeKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = TYPES[(index + step + TYPES.length) % TYPES.length];
    if (!next) return;
    setValue("type", next.value, { shouldDirty: true });
    event.currentTarget.parentElement
      ?.querySelector<HTMLButtonElement>(`[data-value="${next.value}"]`)
      ?.focus();
  }

  function onSubmit(data: CreateFeedbackInput) {
    submit.mutate(
      {
        ...data,
        pageUrl: typeof window !== "undefined" ? window.location.pathname : null,
        appVersion: APP_VERSION,
        userAgent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 500) : null,
      },
      {
        onSuccess: () => {
          toast.success(t("success"));
          onOpenChange(false);
        },
        onError: () => toast.error(t("error")),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t("title")}>
            {TYPES.map(({ value, Icon, labelKey }, index) => {
              const active = selectedType === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-value={value}
                  tabIndex={active ? 0 : -1}
                  onClick={() => setValue("type", value, { shouldDirty: true })}
                  onKeyDown={(event) => handleTypeKeyDown(event, index)}
                  className={cn(
                    "flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-primary bg-accent text-accent-foreground"
                      : "border-border text-muted-foreground hover:bg-muted",
                  )}
                >
                  <Icon className="h-5 w-5" stroke={active ? 2.5 : 2} />
                  <span>{t(labelKey)}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            <Label htmlFor="feedback-message">{t("messageLabel")}</Label>
            <Textarea
              id="feedback-message"
              rows={5}
              placeholder={t("messagePlaceholder")}
              {...register("message")}
              aria-invalid={!!errors.message}
              aria-describedby={errors.message ? "feedback-message-error" : undefined}
            />
            {errors.message && (
              <p id="feedback-message-error" className="text-sm text-destructive">
                {t("messageRequired")}
              </p>
            )}
          </div>

          <p className="text-xs text-muted-foreground">{t("contextNote")}</p>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={submit.isPending}>
              {submit.isPending ? (
                t("sending")
              ) : (
                <>
                  {t("submit")}
                  <IconSendFilled className="ml-1.5 h-4 w-4" />
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
