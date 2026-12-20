import { z } from "zod";
import { SignupMode, UserRole } from "@arcula/shared-types";

/** NIST SP 800-63B: at least 8 characters, and accept long passphrases. */
export const PASSWORD_MIN_LENGTH = 8;
/** An upper bound keeps one request from making the server hash megabytes. */
export const PASSWORD_MAX_LENGTH = 256;

export const emailSchema = z.string().trim().toLowerCase().email().max(320);

export const passwordSchema = z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH);

const displayNameSchema = z.string().trim().min(1).max(100);

/** Login checks the password only; the length rules apply when one is set. */
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});

/** The first account on a new install. It becomes the admin. */
export const setupSchema = z.object({
  /** The one-time code the API prints to its log while no account exists. */
  setupCode: z.string().trim().min(1).max(40),
  email: emailSchema,
  password: passwordSchema,
  displayName: displayNameSchema,
});

export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: displayNameSchema,
  /** Required unless the admin opened sign-up to everyone. */
  inviteToken: z.string().min(1).max(200).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(PASSWORD_MAX_LENGTH),
  newPassword: passwordSchema,
});

export const requestPasswordResetSchema = z.object({
  email: emailSchema,
});

export const confirmPasswordResetSchema = z.object({
  token: z.string().min(1).max(200),
  password: passwordSchema,
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SetupInput = z.infer<typeof setupSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type RequestPasswordResetInput = z.infer<typeof requestPasswordResetSchema>;
export type ConfirmPasswordResetInput = z.infer<typeof confirmPasswordResetSchema>;

const roleSchema = z.nativeEnum(UserRole);

/** The admin's change to another user: a new role, or disabling and enabling the account. */
export const updateManagedUserSchema = z
  .object({
    role: roleSchema.optional(),
    disabled: z.boolean().optional(),
  })
  .refine((v) => v.role !== undefined || v.disabled !== undefined, {
    message: "Nothing to change",
  });

export const createInviteSchema = z.object({
  /** When set, only this email can use the invite. */
  email: emailSchema.optional(),
  role: roleSchema.default(UserRole.MEMBER),
});

export const updateInstanceSettingsSchema = z.object({
  signupMode: z.nativeEnum(SignupMode),
});

export type UpdateManagedUserInput = z.infer<typeof updateManagedUserSchema>;
export type CreateInviteInput = z.infer<typeof createInviteSchema>;
export type UpdateInstanceSettingsInput = z.infer<typeof updateInstanceSettingsSchema>;
