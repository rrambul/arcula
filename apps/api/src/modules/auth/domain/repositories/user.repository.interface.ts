import type { UserRole } from "@arcula/shared-types";
import type { UserEntity } from "../entities/user.entity";

export interface NewUser {
  email: string;
  passwordHash: string;
  role: UserRole;
  displayName: string;
}

/** A user as the admin's list shows them: the login joined with the profile's name. */
export interface UserListRow {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  disabledAt: Date | null;
  createdAt: Date;
}

export interface IUserRepository {
  findById(id: string): Promise<UserEntity | null>;
  findByEmail(email: string): Promise<UserEntity | null>;
  count(): Promise<number>;
  /**
   * Creates the admin and its profile only while no user exists, under a lock,
   * so two setup requests at once make exactly one admin. Null when a user
   * already exists.
   */
  createFirstAdmin(data: Omit<NewUser, "role">): Promise<UserEntity | null>;
  /** Creates the login and its profile. Throws EmailTakenError when the email is in use. */
  create(data: NewUser): Promise<UserEntity>;
  updatePasswordHash(id: string, passwordHash: string): Promise<void>;
  /** Refuses the user's access tokens issued before `at`. */
  invalidateAccessTokens(id: string, at: Date): Promise<void>;
  list(): Promise<UserListRow[]>;
  setRole(id: string, role: UserRole): Promise<void>;
  setDisabledAt(id: string, at: Date | null): Promise<void>;
  /**
   * Holds the install-wide administration lock until the open unit of work
   * ends, so admin changes (roles, disabling, deleting) happen one at a time.
   */
  lockAdministration(): Promise<void>;
  /** Enabled admins other than `exceptId`. */
  countActiveAdmins(exceptId: string): Promise<number>;
  /** Deletes the login and, by cascade, everything the user owns. */
  delete(id: string): Promise<void>;
}

export const USER_REPOSITORY = Symbol("IUserRepository");
