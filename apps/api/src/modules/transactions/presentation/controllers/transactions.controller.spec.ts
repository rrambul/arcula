import { TransactionsController } from "./transactions.controller";

describe("TransactionsController", () => {
  let controller: TransactionsController;
  const mockList = { execute: jest.fn() };
  const mockCreate = { execute: jest.fn() };
  const mockUpdate = { execute: jest.fn() };
  const mockDelete = { execute: jest.fn() };
  const mockDeleteRecurring = { execute: jest.fn() };
  const mockCopyMonth = { execute: jest.fn() };
  const mockBulkUpdateStatus = { execute: jest.fn() };

  beforeEach(() => {
    controller = new TransactionsController(
      mockList as any,
      mockCreate as any,
      mockUpdate as any,
      mockDelete as any,
      mockDeleteRecurring as any,
      mockCopyMonth as any,
      mockBulkUpdateStatus as any,
    );
    jest.clearAllMocks();
  });

  it("copyToMonth delegates to copyMonth", async () => {
    const body = { fromMonth: "2026-01", toMonth: "2026-02" };
    await controller.copyToMonth("user-1", body);
    expect(mockCopyMonth.execute).toHaveBeenCalledWith("user-1", body);
  });

  it("findAll delegates to listTransactions with query", async () => {
    const query = { month: "2026-05" };
    await controller.findAll("user-1", query);
    expect(mockList.execute).toHaveBeenCalledWith("user-1", query);
  });

  it("create delegates to createTransaction", async () => {
    const body = { title: "Test", amount: 100 };
    await controller.create("user-1", body as any);
    expect(mockCreate.execute).toHaveBeenCalledWith("user-1", body);
  });

  it("update delegates to updateTransaction", async () => {
    const body = { title: "Updated" };
    await controller.update("user-1", "tx-1", body);
    expect(mockUpdate.execute).toHaveBeenCalledWith("tx-1", "user-1", body);
  });

  it("remove delegates to deleteTransaction", async () => {
    await controller.remove("user-1", "tx-1");
    expect(mockDelete.execute).toHaveBeenCalledWith("tx-1", "user-1");
  });

  it("removeRecurringGroup delegates to deleteRecurringGroup", async () => {
    await controller.removeRecurringGroup("user-1", "rg-1");
    expect(mockDeleteRecurring.execute).toHaveBeenCalledWith("rg-1", "user-1");
  });

  it("updateStatuses delegates the whole batch to bulkUpdateStatus", async () => {
    const body = {
      items: [
        { id: "tx-1", status: "PAID" },
        { id: "tx-2", status: "PAID" },
      ],
    };
    await controller.updateStatuses("user-1", body as any);
    expect(mockBulkUpdateStatus.execute).toHaveBeenCalledWith("user-1", body);
  });
});
