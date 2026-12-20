"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { UserRole } from "@arcula/shared-types";
import { IconUserPlus as UserPlus } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/responsive-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { FieldError } from "@/components/ui/field-error";
import { useCreateInvite } from "../api/use-admin";
import {
  INVITE_FORM_DEFAULTS,
  inviteFormSchema,
  toCreateInviteInput,
  type InviteFormValues,
} from "../lib/invite-form";
import { CopyLinkField } from "./copy-link-field";

/**
 * Makes an invite link, optionally locked to one email, then shows it. The
 * link is in the create answer only, so the dialog keeps it until closed.
 */
export function CreateInviteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const createInvite = useCreateInvite();
  const { reset: resetMutation } = createInvite;
  const invite = createInvite.data;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteFormValues>({
    resolver: zodResolver(inviteFormSchema),
    defaultValues: INVITE_FORM_DEFAULTS,
  });

  useEffect(() => {
    if (open) return;
    reset(INVITE_FORM_DEFAULTS);
    resetMutation();
  }, [open, reset, resetMutation]);

  async function onSubmit(values: InviteFormValues) {
    try {
      await createInvite.mutateAsync(toCreateInviteInput(values));
    } catch {
      // The global mutation handler already showed the error.
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus aria-hidden className="h-5 w-5" />
            {t("inviteSomeone")}
          </DialogTitle>
          <DialogDescription>
            {invite ? t("inviteReady") : t("createInviteDescription")}
          </DialogDescription>
        </DialogHeader>
        {invite ? (
          <>
            <div className="space-y-3">
              <CopyLinkField id="invite-link-url" url={invite.url} />
              <p className="text-sm">{t("inviteLinkOnce")}</p>
            </div>
            <DialogFooter>
              <Button onClick={onClose}>{t("done")}</Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="invite-email">{t("inviteEmail")}</Label>
              <Input
                id="invite-email"
                type="email"
                autoComplete="off"
                {...register("email")}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "invite-email-error" : "invite-email-hint"}
              />
              <p id="invite-email-hint" className="text-xs text-muted-foreground">
                {t("inviteEmailHint")}
              </p>
              <FieldError id="invite-email-error" error={errors.email} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="invite-role">{t("inviteRole")}</Label>
              <Select id="invite-role" {...register("role")} aria-describedby="invite-role-hint">
                <option value={UserRole.MEMBER}>{t("roleMember")}</option>
                <option value={UserRole.ADMIN}>{t("roleAdmin")}</option>
              </Select>
              <p id="invite-role-hint" className="text-xs text-muted-foreground">
                {t("inviteRoleHint")}
              </p>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>
                {tc("cancel")}
              </Button>
              <Button type="submit" disabled={createInvite.isPending}>
                {createInvite.isPending ? t("making") : t("createInvite")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
