import { ForbiddenException, UnauthorizedException, type ExecutionContext } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import { JwtAuthGuard } from "./jwt-auth.guard";
import { IS_PUBLIC_KEY } from "./public.decorator";
import { IS_ADMIN_ONLY_KEY } from "./admin-only.decorator";
import type { AccessTokens } from "./access-tokens";
import type { ActiveUsers } from "./active-users";

describe("JwtAuthGuard", () => {
  let reflector: { getAllAndOverride: jest.Mock };
  let tokens: { verify: jest.Mock };
  let activeUsers: { roleOf: jest.Mock };
  let guard: JwtAuthGuard;
  let metadata: Record<string, boolean>;

  const handler = () => undefined;
  class Controller {
    handle(): void {}
  }

  function contextWith(authorization?: string) {
    const request: { headers: { authorization?: string }; userId?: string } = {
      headers: authorization === undefined ? {} : { authorization },
    };
    const context = {
      getHandler: () => handler,
      getClass: () => Controller,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { context, request };
  }

  beforeEach(() => {
    metadata = {};
    reflector = {
      getAllAndOverride: jest.fn((key: string) => metadata[key] ?? undefined),
    };
    tokens = { verify: jest.fn().mockReturnValue("user-1") };
    activeUsers = { roleOf: jest.fn().mockResolvedValue("MEMBER") };
    guard = new JwtAuthGuard(
      reflector as unknown as Reflector,
      tokens as unknown as AccessTokens,
      activeUsers as unknown as ActiveUsers,
    );
  });

  it("lets a public route through without a token", async () => {
    metadata[IS_PUBLIC_KEY] = true;
    const { context, request } = contextWith();
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(IS_PUBLIC_KEY, [handler, Controller]);
    expect(tokens.verify).not.toHaveBeenCalled();
    expect(request.userId).toBeUndefined();
  });

  it("answers 401 without an authorization header", async () => {
    await expect(guard.canActivate(contextWith().context)).rejects.toThrow(
      new UnauthorizedException("Missing authorization token"),
    );
  });

  it.each(["Basic abc", "Bearer", "Bearer ", "token-only", ""])(
    "answers 401 for the malformed header %p",
    async (header) => {
      await expect(guard.canActivate(contextWith(header).context)).rejects.toThrow(
        "Missing authorization token",
      );
      expect(tokens.verify).not.toHaveBeenCalled();
    },
  );

  it("answers 401 for a bad or expired token", async () => {
    tokens.verify.mockReturnValue(null);
    await expect(guard.canActivate(contextWith("Bearer bad").context)).rejects.toThrow(
      new UnauthorizedException("Invalid or expired token"),
    );
    expect(tokens.verify).toHaveBeenCalledWith("bad");
    expect(activeUsers.roleOf).not.toHaveBeenCalled();
  });

  it("answers 401 for a deleted or disabled user", async () => {
    activeUsers.roleOf.mockResolvedValue(null);
    await expect(guard.canActivate(contextWith("Bearer good").context)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(activeUsers.roleOf).toHaveBeenCalledWith("user-1");
  });

  it("sets request.userId for a valid token", async () => {
    const { context, request } = contextWith("Bearer good");
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.userId).toBe("user-1");
  });

  it("answers 403 to a member on an admin-only route", async () => {
    metadata[IS_ADMIN_ONLY_KEY] = true;
    const { context, request } = contextWith("Bearer good");
    await expect(guard.canActivate(context)).rejects.toThrow(
      new ForbiddenException("Only an admin can do this"),
    );
    expect(request.userId).toBeUndefined();
  });

  it("lets an admin through an admin-only route", async () => {
    metadata[IS_ADMIN_ONLY_KEY] = true;
    activeUsers.roleOf.mockResolvedValue("ADMIN");
    const { context, request } = contextWith("Bearer good");
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.userId).toBe("user-1");
  });
});
