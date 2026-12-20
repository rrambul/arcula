"use client";

import { useTranslations } from "next-intl";
import { UserRole, type ManagedUser } from "@arcula/shared-types";
import {
  IconDots as Dots,
  IconKey as Key,
  IconShield as Shield,
  IconTrash as Trash2,
  IconUser as User,
  IconUserCheck as UserCheck,
  IconUserOff as UserOff,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { managedUserName } from "../lib/managed-users";

/** What a user's actions do, wired once by the card and handed to each row. */
export interface ManagedUserActions {
  onToggleRole: (user: ManagedUser) => void;
  onToggleDisabled: (user: ManagedUser) => void;
  onResetLink: (user: ManagedUser) => void;
  onDelete: (user: ManagedUser) => void;
}

/** Another user's "⋯" menu. The admin's own row has none: the API refuses those changes. */
export function ManagedUserActionsMenu({
  user,
  actions,
}: {
  user: ManagedUser;
  actions: ManagedUserActions;
}) {
  const t = useTranslations("admin");
  const isAdmin = user.role === UserRole.ADMIN;
  return (
    // Not modal: an item opens a dialog, and a modal menu closing under an
    // opening dialog can leave the page locked against the pointer.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-11 w-11 shrink-0 text-muted-foreground sm:h-8 sm:w-8"
          aria-label={t("userActions", { name: managedUserName(user) })}
        >
          <Dots aria-hidden className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => actions.onToggleRole(user)}>
          {isAdmin ? <User aria-hidden /> : <Shield aria-hidden />}
          {isAdmin ? t("makeMember") : t("makeAdmin")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => actions.onToggleDisabled(user)}>
          {user.disabledAt ? <UserCheck aria-hidden /> : <UserOff aria-hidden />}
          {user.disabledAt ? t("enable") : t("disable")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => actions.onResetLink(user)}>
          <Key aria-hidden />
          {t("makeResetLink")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => actions.onDelete(user)}
          className="text-destructive focus:text-destructive"
        >
          <Trash2 aria-hidden />
          {t("deleteUser")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
