import { SignupMode } from "@arcula/shared-types";
import type { SetupCode } from "../setup-code";
import { GetAuthStatusUseCase } from "./get-auth-status.use-case";

describe("GetAuthStatusUseCase", () => {
  let setupCode: { current: jest.Mock };

  beforeEach(() => {
    setupCode = { current: jest.fn().mockReturnValue("ABCD-EFGH-JKMN") };
  });

  const make = (count: number, signupMode: SignupMode, enabled: boolean) =>
    new GetAuthStatusUseCase(
      { count: jest.fn().mockResolvedValue(count) } as any,
      { get: jest.fn().mockResolvedValue({ signupMode }) } as any,
      { enabled, send: jest.fn() },
      setupCode as unknown as SetupCode,
    );

  it("needs setup while there is no user", async () => {
    await expect(make(0, SignupMode.INVITE_ONLY, false).execute()).resolves.toEqual({
      needsSetup: true,
      signupOpen: false,
      emailEnabled: false,
    });
    // Makes sure a setup code exists and was printed; it never goes in the answer.
    expect(setupCode.current).toHaveBeenCalledTimes(1);
  });

  it("reports open sign-up and email", async () => {
    await expect(make(2, SignupMode.OPEN, true).execute()).resolves.toEqual({
      needsSetup: false,
      signupOpen: true,
      emailEnabled: true,
    });
    expect(setupCode.current).not.toHaveBeenCalled();
  });
});
