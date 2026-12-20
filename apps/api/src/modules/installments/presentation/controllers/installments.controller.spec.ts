import { InstallmentsController } from "./installments.controller";

describe("InstallmentsController", () => {
  let controller: InstallmentsController;
  const mockList = { execute: jest.fn() };
  const mockCreate = { execute: jest.fn() };
  const mockUpdate = { execute: jest.fn() };
  const mockDelete = { execute: jest.fn() };
  const mockConfirm = { execute: jest.fn() };
  const mockBulkUpdate = { execute: jest.fn() };
  const mockBulkDelete = { execute: jest.fn() };
  const mockReschedule = { execute: jest.fn() };

  beforeEach(() => {
    controller = new InstallmentsController(
      mockList as any,
      mockCreate as any,
      mockUpdate as any,
      mockDelete as any,
      mockConfirm as any,
      mockBulkUpdate as any,
      mockBulkDelete as any,
      mockReschedule as any,
    );
    jest.clearAllMocks();
  });

  it("findAll delegates to listPurchases", async () => {
    await controller.findAll("user-1");
    expect(mockList.execute).toHaveBeenCalledWith("user-1");
  });

  it("create delegates to createPurchase", async () => {
    const body = { title: "Laptop", totalAmount: 5000 };
    await controller.create("user-1", body as any);
    expect(mockCreate.execute).toHaveBeenCalledWith("user-1", body);
  });

  it("update delegates to updatePurchase", async () => {
    const body = { title: "Updated" };
    await controller.update("user-1", "inst-1", body);
    expect(mockUpdate.execute).toHaveBeenCalledWith("inst-1", "user-1", body);
  });

  it("remove delegates to deletePurchase", async () => {
    await controller.remove("user-1", "inst-1");
    expect(mockDelete.execute).toHaveBeenCalledWith("inst-1", "user-1");
  });

  it("confirm delegates to confirmPurchase", async () => {
    const body = { markElapsedAsPaid: true };
    await controller.confirm("user-1", "inst-1", body);
    expect(mockConfirm.execute).toHaveBeenCalledWith("inst-1", "user-1", body);
  });

  it("reschedule delegates to reschedulePurchase", async () => {
    const body = { numInstallments: 6 };
    await controller.reschedule("user-1", "inst-1", body);
    expect(mockReschedule.execute).toHaveBeenCalledWith("inst-1", "user-1", body);
  });

  it("bulkUpdate delegates to bulkUpdateTransactions", async () => {
    const body = { patch: { categoryId: "cat-1" } };
    await controller.bulkUpdate("user-1", "inst-1", body);
    expect(mockBulkUpdate.execute).toHaveBeenCalledWith("inst-1", "user-1", body);
  });

  it("bulkDelete delegates to bulkDeleteTransactions", async () => {
    const body = { select: { fromInstallment: 4 } };
    await controller.bulkDelete("user-1", "inst-1", body);
    expect(mockBulkDelete.execute).toHaveBeenCalledWith("inst-1", "user-1", body);
  });
});
