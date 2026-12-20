import { GoogleDriveController } from "./google-drive.controller";

describe("GoogleDriveController", () => {
  const getStatus = { execute: jest.fn() };
  const getAuthUrl = { execute: jest.fn() };
  const connect = { execute: jest.fn() };
  const update = { execute: jest.fn() };
  const disconnect = { execute: jest.fn().mockResolvedValue(undefined) };
  const sync = { execute: jest.fn() };
  const controller = new GoogleDriveController(
    getStatus as any,
    getAuthUrl as any,
    connect as any,
    update as any,
    disconnect as any,
    sync as any,
  );

  beforeEach(() => jest.clearAllMocks());

  it("delegates the status, auth URL, settings and sync", async () => {
    await controller.status("user-1");
    controller.authUrl("user-1");
    await controller.update("user-1", { autoSync: false });
    await controller.sync("user-1");

    expect(getStatus.execute).toHaveBeenCalledWith("user-1");
    expect(getAuthUrl.execute).toHaveBeenCalledWith("user-1", expect.any(Date));
    expect(update.execute).toHaveBeenCalledWith("user-1", { autoSync: false });
    expect(sync.execute).toHaveBeenCalledWith("user-1", expect.any(Date));
  });

  it("normalizes the locale on connect", async () => {
    await controller.connect("user-1", { code: "c", state: "s" }, "en-US");
    expect(connect.execute).toHaveBeenCalledWith(
      "user-1",
      { code: "c", state: "s" },
      "en",
      expect.any(Date),
    );

    await controller.connect("user-1", { code: "c", state: "s" });
    expect(connect.execute).toHaveBeenLastCalledWith(
      "user-1",
      { code: "c", state: "s" },
      "pt-BR",
      expect.any(Date),
    );
  });

  it("disconnects with no body", async () => {
    await expect(controller.disconnect("user-1")).resolves.toBeUndefined();
    expect(disconnect.execute).toHaveBeenCalledWith("user-1");
  });
});
