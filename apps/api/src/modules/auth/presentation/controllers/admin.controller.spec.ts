import { SignupMode, UserRole } from "@arcula/shared-types";
import { AdminController } from "./admin.controller";

describe("AdminController", () => {
  const listUsers = { execute: jest.fn().mockResolvedValue([]) };
  const updateUser = { execute: jest.fn().mockResolvedValue({ id: "bia" }) };
  const deleteUser = { execute: jest.fn().mockResolvedValue(undefined) };
  const createResetLink = { execute: jest.fn().mockResolvedValue({ url: "u", expiresAt: "e" }) };
  const invites = {
    list: jest.fn().mockResolvedValue([]),
    create: jest.fn().mockResolvedValue({ id: "inv" }),
    delete: jest.fn().mockResolvedValue(undefined),
  };
  const settings = {
    get: jest.fn().mockResolvedValue({ signupMode: SignupMode.OPEN }),
    update: jest.fn().mockResolvedValue({ signupMode: SignupMode.OPEN }),
  };
  const controller = new AdminController(
    listUsers as any,
    updateUser as any,
    deleteUser as any,
    createResetLink as any,
    invites as any,
    settings as any,
  );

  it("passes each request to its use case with the admin's id", async () => {
    await controller.users();
    expect(listUsers.execute).toHaveBeenCalled();

    await controller.update("ana", "bia", { role: UserRole.ADMIN });
    expect(updateUser.execute).toHaveBeenCalledWith("ana", "bia", { role: UserRole.ADMIN });

    await controller.remove("ana", "bia");
    expect(deleteUser.execute).toHaveBeenCalledWith("ana", "bia");

    expect(await controller.resetLink("ana", "bia")).toEqual({ url: "u", expiresAt: "e" });
    expect(createResetLink.execute).toHaveBeenCalledWith("ana", "bia");

    await controller.listInvites();
    await controller.createInvite("ana", { role: UserRole.MEMBER });
    expect(invites.create).toHaveBeenCalledWith("ana", { role: UserRole.MEMBER });
    await controller.deleteInvite("inv");
    expect(invites.delete).toHaveBeenCalledWith("inv");

    await controller.getSettings();
    await controller.updateSettings({ signupMode: SignupMode.OPEN });
    expect(settings.update).toHaveBeenCalledWith({ signupMode: SignupMode.OPEN });
  });
});
