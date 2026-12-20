import { DisconnectDriveUseCase } from "./disconnect-drive.use-case";

describe("DisconnectDriveUseCase", () => {
  let connections: Record<"findByUserId" | "findRefreshToken" | "delete", jest.Mock>;
  let gateway: { revoke: jest.Mock; isConfigured: jest.Mock };
  let useCase: DisconnectDriveUseCase;

  beforeEach(() => {
    connections = {
      findByUserId: jest.fn().mockResolvedValue({ id: "c1" }),
      findRefreshToken: jest.fn().mockResolvedValue("rt"),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    gateway = {
      revoke: jest.fn().mockResolvedValue(undefined),
      isConfigured: jest.fn().mockReturnValue(true),
    };
    const secrets = { isConfigured: jest.fn().mockReturnValue(true) };
    useCase = new DisconnectDriveUseCase(connections as any, gateway as any, secrets as any);
  });

  it("deletes the connection, then revokes its token", async () => {
    await useCase.execute("user-1");

    expect(connections.findRefreshToken).toHaveBeenCalledWith("c1");
    expect(connections.delete).toHaveBeenCalledWith("user-1");
    expect(gateway.revoke).toHaveBeenCalledWith("rt");
    expect(connections.delete.mock.invocationCallOrder[0]).toBeLessThan(
      gateway.revoke.mock.invocationCallOrder[0]!,
    );
  });

  it("still disconnects when the token can no longer be decrypted", async () => {
    connections.findRefreshToken.mockResolvedValue(null);

    await useCase.execute("user-1");

    expect(connections.delete).toHaveBeenCalledWith("user-1");
    expect(gateway.revoke).not.toHaveBeenCalled();
  });

  it("still deletes the row, without reading or revoking the token, when the server is not configured", async () => {
    gateway.isConfigured.mockReturnValue(false);

    await useCase.execute("user-1");

    expect(connections.findByUserId).not.toHaveBeenCalled();
    expect(connections.delete).toHaveBeenCalledWith("user-1");
    expect(gateway.revoke).not.toHaveBeenCalled();
  });

  it("does nothing for a user with no connection", async () => {
    connections.findByUserId.mockResolvedValue(null);

    await useCase.execute("user-1");

    expect(connections.delete).not.toHaveBeenCalled();
    expect(gateway.revoke).not.toHaveBeenCalled();
  });
});
