import { describe, it, expect } from "vitest";
import { UserRole } from "@arcula/shared-types";
import { INVITE_FORM_DEFAULTS, inviteFormSchema, toCreateInviteInput } from "./invite-form";

describe("inviteFormSchema", () => {
  it("accepts a blank email, for a link anyone can use", () => {
    expect(inviteFormSchema.safeParse(INVITE_FORM_DEFAULTS).success).toBe(true);
    expect(inviteFormSchema.safeParse({ email: "   ", role: UserRole.ADMIN }).success).toBe(true);
  });

  it("accepts a valid email and rejects a broken one with a validation key", () => {
    expect(
      inviteFormSchema.safeParse({ email: " bia@home.test ", role: UserRole.MEMBER }).success,
    ).toBe(true);
    const result = inviteFormSchema.safeParse({ email: "bia@", role: UserRole.MEMBER });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("invalidEmail");
  });
});

describe("toCreateInviteInput", () => {
  it("leaves the email out of an open invite", () => {
    expect(toCreateInviteInput({ email: "  ", role: UserRole.MEMBER })).toEqual({
      role: UserRole.MEMBER,
    });
  });

  it("sends a locked invite's email trimmed and lowercased", () => {
    expect(toCreateInviteInput({ email: " Bia@Home.TEST ", role: UserRole.ADMIN })).toEqual({
      email: "bia@home.test",
      role: UserRole.ADMIN,
    });
  });
});
