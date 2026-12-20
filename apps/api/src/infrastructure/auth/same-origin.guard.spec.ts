import { ForbiddenException, type ExecutionContext } from "@nestjs/common";
import { SameOriginGuard } from "./same-origin.guard";

const contextWith = (headers: Record<string, string>) =>
  ({ switchToHttp: () => ({ getRequest: () => ({ headers }) }) }) as unknown as ExecutionContext;

describe("SameOriginGuard", () => {
  const guard = new SameOriginGuard();

  it.each(["same-origin", "none"])("lets a %s request through", (site) => {
    expect(guard.canActivate(contextWith({ "sec-fetch-site": site }))).toBe(true);
  });

  it("lets a request without the header through (not a browser)", () => {
    expect(guard.canActivate(contextWith({}))).toBe(true);
  });

  it.each(["cross-site", "same-site"])("refuses a %s request", (site) => {
    expect(() => guard.canActivate(contextWith({ "sec-fetch-site": site }))).toThrow(
      ForbiddenException,
    );
  });
});
