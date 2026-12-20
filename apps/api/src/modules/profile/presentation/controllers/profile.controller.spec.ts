import { ProfileController } from "./profile.controller";

describe("ProfileController", () => {
  let controller: ProfileController;
  const mockGetProfile = { execute: jest.fn() };
  const mockUpdateProfile = { execute: jest.fn() };
  const mockDeleteAccount = { execute: jest.fn() };
  const mockExportData = { execute: jest.fn() };

  beforeEach(() => {
    controller = new ProfileController(
      mockGetProfile as any,
      mockUpdateProfile as any,
      mockDeleteAccount as any,
      mockExportData as any,
    );
    jest.clearAllMocks();
  });

  it("findOne delegates to getProfile use case", async () => {
    await controller.findOne("user-1");
    expect(mockGetProfile.execute).toHaveBeenCalledWith("user-1");
  });

  it("update delegates to updateProfile use case", async () => {
    const body = { displayName: "New Name" };
    await controller.update("user-1", body);
    expect(mockUpdateProfile.execute).toHaveBeenCalledWith("user-1", body);
  });

  it("remove delegates to deleteAccount use case", async () => {
    await controller.remove("user-1");
    expect(mockDeleteAccount.execute).toHaveBeenCalledWith("user-1");
  });

  it("export delegates to exportData use case", async () => {
    await controller.export("user-1");
    expect(mockExportData.execute).toHaveBeenCalledWith("user-1");
  });
});
