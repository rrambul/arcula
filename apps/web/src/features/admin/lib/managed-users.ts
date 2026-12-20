import type { ManagedUser } from "@arcula/shared-types";

/** The admin's own row first, then everyone else in the order they joined. */
export function orderManagedUsers(users: ManagedUser[], selfId: string | null): ManagedUser[] {
  return [...users].sort(
    (a, b) =>
      Number(b.id === selfId) - Number(a.id === selfId) ||
      Date.parse(a.createdAt) - Date.parse(b.createdAt),
  );
}

/** The name to show: the display name, else the part of the email before the @. */
export function managedUserName(user: Pick<ManagedUser, "displayName" | "email">): string {
  return user.displayName.trim() || user.email.split("@")[0] || user.email;
}
