import type { InviteInfo, ManagedUser } from "@arcula/shared-types";
import type { UserListRow } from "../../domain/repositories/user.repository.interface";
import type { InviteRecord } from "../../domain/repositories/invite.repository.interface";

export const toManagedUser = (row: UserListRow): ManagedUser => ({
  id: row.id,
  email: row.email,
  displayName: row.displayName,
  role: row.role,
  disabledAt: row.disabledAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
});

export const toInviteInfo = (row: InviteRecord): InviteInfo => ({
  id: row.id,
  email: row.email,
  role: row.role,
  expiresAt: row.expiresAt.toISOString(),
  createdAt: row.createdAt.toISOString(),
});
