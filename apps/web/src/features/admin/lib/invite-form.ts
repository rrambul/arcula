import { z } from "zod";
import { UserRole } from "@arcula/shared-types";
import type { CreateInviteInput } from "@arcula/shared-validators";

/**
 * The "Invite someone" form. The email is optional: blank makes a link anyone
 * can use; one typed locks the invite to that address. Messages are keys of
 * the `validation` namespace.
 */
export const inviteFormSchema = z.object({
  email: z
    .string()
    .trim()
    .refine((value) => value === "" || z.string().email().safeParse(value).success, {
      message: "invalidEmail",
    }),
  role: z.nativeEnum(UserRole),
});

export type InviteFormValues = z.infer<typeof inviteFormSchema>;

export const INVITE_FORM_DEFAULTS: InviteFormValues = { email: "", role: UserRole.MEMBER };

/** The request body: no `email` at all for an open invite. */
export function toCreateInviteInput(values: InviteFormValues): CreateInviteInput {
  const email = values.email.trim().toLowerCase();
  return email ? { email, role: values.role } : { role: values.role };
}
