import { SignupMode } from "@arcula/shared-types";
import { GetAuthStatusUseCase } from "./get-auth-status.use-case";

describe("GetAuthStatusUseCase", () => {
  const make = (count: number, signupMode: SignupMode, enabled: boolean) =>
    new GetAuthStatusUseCase(
      { count: jest.fn().mockResolvedValue(count) } as any,
      { get: jest.fn().mockResolvedValue({ signupMode }) } as any,
      { enabled, send: jest.fn() },
    );

  it("needs setup while there is no user", async () => {
    await expect(make(0, SignupMode.INVITE_ONLY, false).execute()).resolves.toEqual({
      needsSetup: true,
      signupOpen: false,
      emailEnabled: false,
    });
  });

  it("reports open sign-up and email", async () => {
    await expect(make(2, SignupMode.OPEN, true).execute()).resolves.toEqual({
      needsSetup: false,
      signupOpen: true,
      emailEnabled: true,
    });
  });
});
