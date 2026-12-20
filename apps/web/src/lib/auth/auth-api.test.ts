import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  jsonResponse,
  makeAuthSession,
  makeAuthUser,
  restoreWebLocks,
  stubWebLocks,
} from "@/test-utils";
import { ApiError } from "@/lib/api-error";
import { clearDataCache } from "@/lib/pwa/data-cache";
import {
  changePassword,
  confirmPasswordReset,
  fetchAuthStatus,
  requestPasswordReset,
  setupAdmin,
  signIn,
  signOut,
  signUp,
} from "./auth-api";
import { getUser, isSessionKnown, setSession } from "./session";

vi.mock("@/lib/pwa/data-cache", () => ({ clearDataCache: vi.fn(() => Promise.resolve()) }));

const mockFetch = vi.fn<typeof fetch>();
let lockRequest: ReturnType<typeof stubWebLocks>;

beforeEach(() => {
  vi.stubGlobal("fetch", mockFetch);
  lockRequest = stubWebLocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
  mockFetch.mockReset();
  vi.mocked(clearDataCache).mockClear();
  restoreWebLocks();
});

const call = (n = 0) => {
  const [url, init] = mockFetch.mock.calls[n]!;
  return {
    url,
    method: init?.method,
    credentials: init?.credentials,
    headers: init?.headers as Record<string, string>,
    body: typeof init?.body === "string" ? (JSON.parse(init.body) as unknown) : init?.body,
  };
};

describe("fetchAuthStatus", () => {
  it("reads the install's public status", async () => {
    const status = { needsSetup: false, signupOpen: true, emailEnabled: false };
    mockFetch.mockResolvedValue(jsonResponse(status));

    await expect(fetchAuthStatus()).resolves.toEqual(status);

    expect(mockFetch).toHaveBeenCalledWith("/api/auth/setup", { credentials: "same-origin" });
  });

  it("throws an ApiError when the API fails", async () => {
    mockFetch.mockResolvedValue(jsonResponse({ message: "Down" }, 502));

    await expect(fetchAuthStatus()).rejects.toMatchObject({ statusCode: 502, message: "Down" });
  });
});

describe.each([
  [
    "setupAdmin",
    () =>
      setupAdmin({
        email: "a@b.co",
        password: "12345678",
        displayName: "Admin",
        setupCode: "ABCD-EFGH-JKMN",
      }),
    "/api/auth/setup",
    { email: "a@b.co", password: "12345678", displayName: "Admin", setupCode: "ABCD-EFGH-JKMN" },
  ],
  [
    "signUp",
    () => signUp({ email: "a@b.co", password: "12345678", displayName: "Sam", inviteToken: "tok" }),
    "/api/auth/signup",
    { email: "a@b.co", password: "12345678", displayName: "Sam", inviteToken: "tok" },
  ],
  [
    "signIn",
    () => signIn({ email: "a@b.co", password: "12345678" }),
    "/api/auth/login",
    { email: "a@b.co", password: "12345678" },
  ],
])("%s", (_name, run, url, body) => {
  it("posts the fields as JSON and keeps the session it gets back", async () => {
    const session = makeAuthSession({ user: makeAuthUser({ id: "new-user" }) });
    mockFetch.mockResolvedValue(jsonResponse(session));

    await expect(run()).resolves.toEqual(session);

    expect(call()).toEqual({
      url,
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body,
    });
    expect(getUser()).toEqual(session.user);
  });

  it("empties the last user's offline data before keeping the new session", async () => {
    mockFetch.mockResolvedValue(jsonResponse(makeAuthSession()));
    let userWhenCleared: unknown = "not cleared";
    vi.mocked(clearDataCache).mockImplementationOnce(() => {
      userWhenCleared = getUser();
      return Promise.resolve();
    });

    await run();

    expect(clearDataCache).toHaveBeenCalledTimes(1);
    expect(userWhenCleared).toBeNull();
  });

  it("throws the API's refusal and keeps no session", async () => {
    mockFetch.mockResolvedValue(jsonResponse({ message: "No" }, 409));

    const error = await run().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ statusCode: 409 });
    expect(getUser()).toBeNull();
    expect(clearDataCache).not.toHaveBeenCalled();
  });
});

describe("signOut", () => {
  it("ends the session on the server, then here", async () => {
    setSession(makeAuthSession());
    mockFetch.mockResolvedValue(new Response(null, { status: 204 }));

    await signOut();

    expect(call()).toMatchObject({ url: "/api/auth/logout", method: "POST", body: undefined });
    expect(getUser()).toBeNull();
    expect(isSessionKnown()).toBe(true);
    expect(clearDataCache).toHaveBeenCalledTimes(1);
  });

  it("posts under the refresh's Web Lock, so it never overlaps a refresh", async () => {
    setSession(makeAuthSession());
    let lockHeld = false;
    lockRequest.mockImplementation(async (_name: string, callback: () => unknown) => {
      lockHeld = true;
      try {
        return await callback();
      } finally {
        lockHeld = false;
      }
    });
    let heldDuringPost: boolean | undefined;
    mockFetch.mockImplementation(() => {
      heldDuringPost = lockHeld;
      return Promise.resolve(new Response(null, { status: 204 }));
    });

    await signOut();

    expect(lockRequest).toHaveBeenCalledWith("arcula-auth-refresh", expect.any(Function));
    expect(heldDuringPost).toBe(true);
  });

  it("forgets the session and the offline data here even when the server call fails", async () => {
    setSession(makeAuthSession());
    mockFetch.mockRejectedValue(new TypeError("offline"));

    await expect(signOut()).rejects.toThrow("offline");

    expect(getUser()).toBeNull();
    expect(clearDataCache).toHaveBeenCalledTimes(1);
  });

  it("forgets it too when the server refuses", async () => {
    setSession(makeAuthSession());
    mockFetch.mockResolvedValue(jsonResponse({ message: "Nope" }, 500));

    await expect(signOut()).rejects.toBeInstanceOf(ApiError);

    expect(getUser()).toBeNull();
    expect(clearDataCache).toHaveBeenCalledTimes(1);
  });
});

describe("requestPasswordReset", () => {
  it("asks for a link in the reader's language", async () => {
    mockFetch.mockResolvedValue(new Response(null, { status: 204 }));

    await requestPasswordReset("a@b.co", "pt-BR");

    expect(call()).toMatchObject({
      url: "/api/auth/reset/request?locale=pt-BR",
      method: "POST",
      credentials: "same-origin",
      body: { email: "a@b.co" },
    });
  });

  it("throws the refusal", async () => {
    mockFetch.mockResolvedValue(jsonResponse({ message: "Slow down" }, 429));

    await expect(requestPasswordReset("a@b.co", "en")).rejects.toMatchObject({ statusCode: 429 });
  });
});

describe("confirmPasswordReset", () => {
  it("sends the link's token with the new password", async () => {
    mockFetch.mockResolvedValue(new Response(null, { status: 204 }));

    await confirmPasswordReset("tok", "12345678");

    expect(call()).toMatchObject({
      url: "/api/auth/reset/confirm",
      method: "POST",
      body: { token: "tok", password: "12345678" },
    });
    expect(getUser()).toBeNull();
  });
});

describe("changePassword", () => {
  it("sends both passwords with the access token", async () => {
    setSession(makeAuthSession({ accessToken: "access-xyz" }));
    mockFetch.mockResolvedValue(new Response(null, { status: 204 }));

    await changePassword("old-pass", "new-pass1");

    expect(call()).toEqual({
      url: "/api/auth/password",
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Authorization: "Bearer access-xyz" },
      body: { currentPassword: "old-pass", newPassword: "new-pass1" },
    });
  });

  it("throws a wrong current password as a 403", async () => {
    setSession(makeAuthSession());
    mockFetch.mockResolvedValue(jsonResponse({ message: "Wrong password" }, 403));

    await expect(changePassword("x", "new-pass1")).rejects.toMatchObject({ statusCode: 403 });
  });
});
