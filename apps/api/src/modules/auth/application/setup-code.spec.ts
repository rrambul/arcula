import { Logger } from "@nestjs/common";
import type { AuthConfig } from "../../../infrastructure/auth/auth-config";
import { SetupCode } from "./setup-code";

describe("SetupCode", () => {
  let users: { count: jest.Mock };
  let warn: jest.SpyInstance;
  let setupCode: SetupCode;

  const config = { appUrl: "https://money.home.test" } as unknown as AuthConfig;

  beforeEach(() => {
    users = { count: jest.fn().mockResolvedValue(0) };
    warn = jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    setupCode = new SetupCode(users as any, config);
  });

  afterEach(() => jest.restoreAllMocks());

  it("makes a code of three groups of four letters and digits, without look-alikes", () => {
    const code = setupCode.current();
    expect(code).toMatch(/^[A-HJKMNP-TV-Z2-9]{4}-[A-HJKMNP-TV-Z2-9]{4}-[A-HJKMNP-TV-Z2-9]{4}$/);
    expect(code).not.toMatch(/[ILOU01]/);
  });

  it("keeps the same code and logs it only once, with the setup address", () => {
    const code = setupCode.current();
    expect(setupCode.current()).toBe(code);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain(code);
    expect(warn.mock.calls[0][0]).toContain("https://money.home.test/setup");
  });

  it("matches the code whatever the case, dashes or spaces", () => {
    const code = setupCode.current();
    expect(setupCode.matches(code)).toBe(true);
    expect(setupCode.matches(code.toLowerCase())).toBe(true);
    expect(setupCode.matches(code.replace(/-/g, ""))).toBe(true);
    expect(setupCode.matches(` ${code.replace(/-/g, " ")} `)).toBe(true);
  });

  it("refuses a wrong, shorter, longer or empty code", () => {
    const code = setupCode.current();
    const last = code.at(-1) === "A" ? "B" : "A";
    expect(setupCode.matches(code.slice(0, -1) + last)).toBe(false);
    expect(setupCode.matches(code.slice(0, -1))).toBe(false);
    expect(setupCode.matches(`${code}A`)).toBe(false);
    expect(setupCode.matches("")).toBe(false);
  });

  it("makes (and logs) the code on the first match when none exists yet", () => {
    expect(setupCode.matches("ABCD-EFGH-JKMN")).toBe(setupCode.current() === "ABCD-EFGH-JKMN");
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("makes a new code after clear, and the old one stops matching", () => {
    const old = setupCode.current();
    setupCode.clear();
    const next = setupCode.current();
    expect(next).not.toBe(old);
    expect(setupCode.matches(old)).toBe(false);
    expect(setupCode.matches(next)).toBe(true);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  describe("onApplicationBootstrap", () => {
    it("logs a code when the install has no account", async () => {
      await setupCode.onApplicationBootstrap();
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toContain(setupCode.current());
    });

    it("logs nothing when an account exists", async () => {
      users.count.mockResolvedValue(1);
      await setupCode.onApplicationBootstrap();
      expect(warn).not.toHaveBeenCalled();
    });

    it("survives a database error and logs a warning without a code", async () => {
      users.count.mockRejectedValue(new Error("connection refused"));
      await expect(setupCode.onApplicationBootstrap()).resolves.toBeUndefined();
      expect(warn).toHaveBeenCalledWith("Could not check for a first account: connection refused");
      // No code was made: the status check makes and prints it later.
      expect(warn).toHaveBeenCalledTimes(1);
    });
  });
});
