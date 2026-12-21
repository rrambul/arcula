import { DRIVE_SCOPE, GoogleApisDriveGateway } from "./google-apis-drive.gateway";
import {
  GoogleAccessRevokedError,
  GoogleFileNotFoundError,
  GoogleGrantError,
  GoogleRateLimitError,
} from "../../domain/services/google-drive.gateway.interface";

const ENV: Record<string, string> = {
  GOOGLE_CLIENT_ID: "client-id",
  GOOGLE_CLIENT_SECRET: "client-secret",
  GOOGLE_REDIRECT_URI: "http://localhost:3000/settings/google-drive/callback",
};
const configWith = (env: Record<string, string>) =>
  ({ get: jest.fn((name: string) => env[name]) }) as any;

const json = (status: number, body: unknown): Response => {
  const response = {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    clone: () => response,
  };
  return response as unknown as Response;
};

describe("GoogleApisDriveGateway", () => {
  let fetchMock: jest.Mock;
  let gateway: GoogleApisDriveGateway;
  const content = { locale: "en" as const, tabTitle: "T", header: ["A"], rows: [], footer: [null] };

  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock as any;
    gateway = new GoogleApisDriveGateway(configWith(ENV));
  });

  const bodyOf = (call: number) =>
    new URLSearchParams(fetchMock.mock.calls[call][1].body as string);

  it("is configured only with the client id, secret and redirect URI", () => {
    expect(gateway.isConfigured()).toBe(true);
    expect(
      new GoogleApisDriveGateway(configWith({ ...ENV, GOOGLE_CLIENT_SECRET: "" })).isConfigured(),
    ).toBe(false);
  });

  it("refuses to talk to Google without the OAuth client, instead of sending an empty one", async () => {
    const unconfigured = new GoogleApisDriveGateway(configWith({ ...ENV, GOOGLE_CLIENT_ID: "" }));

    expect(() => unconfigured.buildAuthUrl("state")).toThrow("Google Drive sync is not configured");
    await expect(unconfigured.exchangeCode("code")).rejects.toThrow(
      "Google Drive sync is not configured",
    );
    await expect(unconfigured.getAccessToken("refresh")).rejects.toThrow(
      "Google Drive sync is not configured",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks for offline access to drive.file and the email, with the state", () => {
    const url = new URL(gateway.buildAuthUrl("the-state"));
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(url.searchParams.get("scope")).toBe(`openid email ${DRIVE_SCOPE}`);
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.get("prompt")).toBe("consent");
    expect(url.searchParams.get("state")).toBe("the-state");
    expect(url.searchParams.get("redirect_uri")).toBe(ENV.GOOGLE_REDIRECT_URI);
  });

  describe("exchangeCode", () => {
    it("returns the refresh token and the account email", async () => {
      fetchMock
        .mockResolvedValueOnce(
          json(200, {
            access_token: "at",
            refresh_token: "rt",
            scope: `openid ${DRIVE_SCOPE} email`,
          }),
        )
        .mockResolvedValueOnce(json(200, { email: "sam@gmail.com" }));

      await expect(gateway.exchangeCode("code-1")).resolves.toEqual({
        refreshToken: "rt",
        email: "sam@gmail.com",
      });
      expect(bodyOf(0).get("grant_type")).toBe("authorization_code");
      expect(bodyOf(0).get("code")).toBe("code-1");
      expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe("Bearer at");
    });

    it("fails when Google rejects the code", async () => {
      fetchMock.mockResolvedValueOnce(json(400, { error: "invalid_grant" }));
      await expect(gateway.exchangeCode("bad")).rejects.toThrow(GoogleGrantError);
    });

    it("fails when the user unticked the Drive permission", async () => {
      fetchMock.mockResolvedValueOnce(
        json(200, { access_token: "at", refresh_token: "rt", scope: "openid email" }),
      );
      await expect(gateway.exchangeCode("c")).rejects.toThrow(
        "The Google Drive permission was not granted",
      );
    });

    it("fails without a refresh token or an email", async () => {
      fetchMock.mockResolvedValueOnce(json(200, { access_token: "at", scope: DRIVE_SCOPE }));
      await expect(gateway.exchangeCode("c")).rejects.toThrow("refresh token");

      fetchMock
        .mockResolvedValueOnce(
          json(200, { access_token: "at", refresh_token: "rt", scope: DRIVE_SCOPE }),
        )
        .mockResolvedValueOnce(json(200, {}));
      await expect(gateway.exchangeCode("c")).rejects.toThrow("email");

      fetchMock
        .mockResolvedValueOnce(
          json(200, { access_token: "at", refresh_token: "rt", scope: DRIVE_SCOPE }),
        )
        .mockResolvedValueOnce(json(401, {}));
      await expect(gateway.exchangeCode("c")).rejects.toThrow("Could not read the Google account");
    });
  });

  describe("getAccessToken", () => {
    it("trades the refresh token for an access token", async () => {
      fetchMock.mockResolvedValueOnce(json(200, { access_token: "fresh" }));
      await expect(gateway.getAccessToken("rt")).resolves.toBe("fresh");
      expect(bodyOf(0).get("grant_type")).toBe("refresh_token");
      expect(bodyOf(0).get("refresh_token")).toBe("rt");
    });

    it("reports a revoked grant apart from other failures", async () => {
      fetchMock.mockResolvedValueOnce(json(400, { error: "invalid_grant" }));
      await expect(gateway.getAccessToken("rt")).rejects.toThrow(GoogleAccessRevokedError);

      fetchMock.mockResolvedValueOnce(json(500, {}));
      await expect(gateway.getAccessToken("rt")).rejects.toThrow("HTTP 500");

      fetchMock.mockResolvedValueOnce(json(200, {}));
      await expect(gateway.getAccessToken("rt")).rejects.toThrow("no access token");
    });
  });

  it("revokes without ever throwing", async () => {
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    await expect(gateway.revoke("rt")).resolves.toBeUndefined();
    expect(bodyOf(0).get("token")).toBe("rt");
  });

  describe("ensureFolder", () => {
    it("keeps a folder that still exists", async () => {
      fetchMock.mockResolvedValueOnce(json(200, { id: "f1", trashed: false }));
      await expect(gateway.ensureFolder("at", "f1", "Arcula")).resolves.toBe("f1");
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("makes a new folder when there is none, or it was trashed or deleted", async () => {
      fetchMock.mockResolvedValueOnce(json(200, { id: "new-1" }));
      await expect(gateway.ensureFolder("at", null, "Arcula")).resolves.toBe("new-1");
      expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
        name: "Arcula",
        mimeType: "application/vnd.google-apps.folder",
      });

      fetchMock
        .mockResolvedValueOnce(json(200, { id: "f1", trashed: true }))
        .mockResolvedValueOnce(json(200, { id: "new-2" }));
      await expect(gateway.ensureFolder("at", "f1", "Arcula")).resolves.toBe("new-2");

      fetchMock
        .mockResolvedValueOnce(json(404, {}))
        .mockResolvedValueOnce(json(200, { id: "new-3" }));
      await expect(gateway.ensureFolder("at", "f1", "Arcula")).resolves.toBe("new-3");
    });

    it("throws on other errors instead of making a duplicate folder", async () => {
      fetchMock.mockResolvedValueOnce(json(500, { error: { message: "backend" } }));
      await expect(gateway.ensureFolder("at", "f1", "Arcula")).rejects.toThrow(
        "Could not read the Drive folder (HTTP 500: backend)",
      );
    });
  });

  it("creates a spreadsheet in the folder", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { id: "s1" }));
    await expect(gateway.createSpreadsheet("at", "Arcula – 2026-10", "f1")).resolves.toBe("s1");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      name: "Arcula – 2026-10",
      mimeType: "application/vnd.google-apps.spreadsheet",
      parents: ["f1"],
    });

    fetchMock.mockResolvedValueOnce(json(200, {}));
    await expect(gateway.createSpreadsheet("at", "x", "f1")).rejects.toThrow("no file id");
  });

  describe("listTrashedSpreadsheets", () => {
    it("asks Drive for the app’s trashed spreadsheets", async () => {
      fetchMock.mockResolvedValueOnce(json(200, { files: [{ id: "s1" }, { id: "s2" }] }));

      await expect(gateway.listTrashedSpreadsheets("at")).resolves.toEqual(new Set(["s1", "s2"]));

      const url = new URL(fetchMock.mock.calls[0][0]);
      expect(url.searchParams.get("q")).toBe(
        "trashed = true and mimeType = 'application/vnd.google-apps.spreadsheet'",
      );
      expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer at");
    });

    it("follows the next page until Drive has no more", async () => {
      fetchMock
        .mockResolvedValueOnce(json(200, { files: [{ id: "s1" }], nextPageToken: "p2" }))
        .mockResolvedValueOnce(json(200, { files: [{ id: "s2" }] }));

      await expect(gateway.listTrashedSpreadsheets("at")).resolves.toEqual(new Set(["s1", "s2"]));

      expect(new URL(fetchMock.mock.calls[0][0]).searchParams.get("pageToken")).toBeNull();
      expect(new URL(fetchMock.mock.calls[1][0]).searchParams.get("pageToken")).toBe("p2");
    });

    it("handles an empty answer and fails on an error", async () => {
      fetchMock.mockResolvedValueOnce(json(200, {}));
      await expect(gateway.listTrashedSpreadsheets("at")).resolves.toEqual(new Set());

      fetchMock.mockResolvedValueOnce(json(500, {}));
      await expect(gateway.listTrashedSpreadsheets("at")).rejects.toThrow(
        "Could not list the trashed spreadsheets",
      );
    });
  });

  describe("writeSheet", () => {
    it("sends one batchUpdate to the spreadsheet", async () => {
      fetchMock.mockResolvedValueOnce(json(200, {}));
      await gateway.writeSheet("at", "s1", content);
      expect(fetchMock.mock.calls[0][0]).toBe(
        "https://sheets.googleapis.com/v4/spreadsheets/s1:batchUpdate",
      );
      expect(JSON.parse(fetchMock.mock.calls[0][1].body).requests).toHaveLength(4);
    });

    it("maps 404 or a deleted first tab to a missing file, and 429 or a 403 rate limit to a rate limit", async () => {
      fetchMock.mockResolvedValueOnce(json(404, {}));
      await expect(gateway.writeSheet("at", "s1", content)).rejects.toThrow(
        GoogleFileNotFoundError,
      );

      fetchMock.mockResolvedValueOnce(json(429, {}));
      await expect(gateway.writeSheet("at", "s1", content)).rejects.toThrow(GoogleRateLimitError);

      fetchMock.mockResolvedValueOnce(
        json(403, { error: { message: "User rate limit exceeded" } }),
      );
      await expect(gateway.writeSheet("at", "s1", content)).rejects.toThrow(GoogleRateLimitError);

      fetchMock.mockResolvedValueOnce(
        json(400, { error: { message: "Invalid requests[1]: No grid with id: 0" } }),
      );
      await expect(gateway.writeSheet("at", "s1", content)).rejects.toThrow(
        GoogleFileNotFoundError,
      );

      fetchMock.mockResolvedValueOnce(json(400, { error: { message: "Bad value" } }));
      await expect(gateway.writeSheet("at", "s1", content)).rejects.toThrow(
        "Could not write the spreadsheet (HTTP 400: Bad value)",
      );

      fetchMock.mockResolvedValueOnce(json(403, { error: { message: "Forbidden" } }));
      await expect(gateway.writeSheet("at", "s1", content)).rejects.toThrow(
        "Could not write the spreadsheet (HTTP 403: Forbidden)",
      );
    });
  });
});
