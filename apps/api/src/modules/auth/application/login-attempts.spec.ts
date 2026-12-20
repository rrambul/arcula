import { FAILURE_WINDOW_MS, LoginAttempts, MAX_FAILURES } from "./login-attempts";

describe("LoginAttempts", () => {
  it("locks an account after the maximum failures, for the window", () => {
    const attempts = new LoginAttempts();
    for (let i = 0; i < MAX_FAILURES - 1; i++) attempts.recordFailure("a@b.co", 1000);
    expect(attempts.lockedFor("a@b.co", 1000)).toBe(0);
    attempts.recordFailure("a@b.co", 1000);
    expect(attempts.lockedFor("a@b.co", 1000)).toBe(FAILURE_WINDOW_MS);
    expect(attempts.lockedFor("a@b.co", 1000 + FAILURE_WINDOW_MS)).toBe(0);
  });

  it("forgets failures after the window, and on a success", () => {
    const attempts = new LoginAttempts();
    for (let i = 0; i < MAX_FAILURES - 1; i++) attempts.recordFailure("a@b.co", 0);
    attempts.recordFailure("a@b.co", FAILURE_WINDOW_MS + 1);
    expect(attempts.lockedFor("a@b.co", FAILURE_WINDOW_MS + 1)).toBe(0);

    for (let i = 0; i < MAX_FAILURES - 1; i++) attempts.recordFailure("c@d.co", 0);
    attempts.recordSuccess("c@d.co");
    attempts.recordFailure("c@d.co", 0);
    expect(attempts.lockedFor("c@d.co", 0)).toBe(0);
  });

  it("counts each account on its own", () => {
    const attempts = new LoginAttempts();
    for (let i = 0; i < MAX_FAILURES; i++) attempts.recordFailure("a@b.co", 0);
    expect(attempts.lockedFor("other@b.co", 0)).toBe(0);
  });
});
