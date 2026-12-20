import { DriveMapper } from "./drive.mapper";

describe("DriveMapper", () => {
  const raw = {
    id: "c1",
    userId: "user-1",
    googleEmail: "sam@gmail.com",
    refreshToken: "ciphertext",
    folderId: "f1",
    autoSync: false,
    locale: "en",
    status: "REVOKED" as const,
    lastSyncedAt: new Date("2026-10-29T12:00:00.000Z"),
    lastError: "boom",
    syncLockedUntil: null,
    createdAt: new Date("2026-10-01T00:00:00.000Z"),
    updatedAt: new Date("2026-10-02T00:00:00.000Z"),
  };

  it("maps a connection without its refresh token", () => {
    const entity = DriveMapper.connectionToDomain(raw);

    expect(entity.toPlain()).toEqual({
      id: "c1",
      userId: "user-1",
      googleEmail: "sam@gmail.com",
      folderId: "f1",
      autoSync: false,
      locale: "en",
      status: "REVOKED",
      lastSyncedAt: raw.lastSyncedAt,
      lastError: "boom",
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  });

  it("falls back to pt-BR for an unknown stored locale", () => {
    expect(DriveMapper.connectionToDomain({ ...raw, locale: "xx" }).locale).toBe("pt-BR");
  });

  it("maps a month sheet with its connection", () => {
    const syncedAt = new Date("2026-10-29T12:00:00.000Z");
    const sheet = DriveMapper.monthSheetToDomain({
      id: "m1",
      userId: "user-1",
      connectionId: "c1",
      month: "2026-10",
      spreadsheetId: "s1",
      fingerprint: "fp",
      syncedAt,
      createdAt: syncedAt,
      updatedAt: syncedAt,
    });
    expect(sheet.connectionId).toBe("c1");
    expect(sheet.toPlain()).toEqual({
      id: "m1",
      userId: "user-1",
      connectionId: "c1",
      month: "2026-10",
      spreadsheetId: "s1",
      fingerprint: "fp",
      syncedAt,
    });
  });
});
