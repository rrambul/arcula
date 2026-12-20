import { ServiceUnavailableException } from "@nestjs/common";
import { GetDriveAuthUrlUseCase } from "./get-drive-auth-url.use-case";

describe("GetDriveAuthUrlUseCase", () => {
  const now = new Date("2026-10-29T12:00:00.000Z");
  const gateway = {
    isConfigured: jest.fn(),
    buildAuthUrl: jest.fn((state: string) => `https://accounts.google.com/?state=${state}`),
  };
  const secrets = { isConfigured: jest.fn(), createState: jest.fn().mockReturnValue("state-1") };
  const useCase = new GetDriveAuthUrlUseCase(gateway as any, secrets as any);

  beforeEach(() => {
    gateway.isConfigured.mockReturnValue(true);
    secrets.isConfigured.mockReturnValue(true);
  });

  it("builds the consent URL with a state for this user", () => {
    expect(useCase.execute("user-1", now)).toEqual({
      url: "https://accounts.google.com/?state=state-1",
    });
    expect(secrets.createState).toHaveBeenCalledWith("user-1", now);
  });

  it("answers 503 when the server has no Google client", () => {
    gateway.isConfigured.mockReturnValue(false);
    expect(() => useCase.execute("user-1", now)).toThrow(ServiceUnavailableException);
  });
});
