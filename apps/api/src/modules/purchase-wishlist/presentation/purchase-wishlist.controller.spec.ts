import { PurchaseWishlistController } from "./purchase-wishlist.controller";

describe("PurchaseWishlistController", () => {
  let controller: PurchaseWishlistController;
  const mockList = { execute: jest.fn() };
  const mockCreate = { execute: jest.fn() };
  const mockUpdate = { execute: jest.fn() };
  const mockDelete = { execute: jest.fn() };
  const mockReorder = { execute: jest.fn() };
  const mockSchedule = { execute: jest.fn() };

  beforeEach(() => {
    controller = new PurchaseWishlistController(
      mockList as any,
      mockCreate as any,
      mockUpdate as any,
      mockDelete as any,
      mockReorder as any,
      mockSchedule as any,
    );
    jest.clearAllMocks();
  });

  it("schedule delegates to scheduleUseCase", async () => {
    const body = { categoryId: "550e8400-e29b-41d4-a716-446655440000" };
    mockSchedule.execute.mockResolvedValue({ id: "w-1", transactionId: "tx-1" });
    const result = await controller.schedule("w-1", "user-1", body);
    expect(mockSchedule.execute).toHaveBeenCalledWith("w-1", "user-1", body);
    expect(result).toEqual({ id: "w-1", transactionId: "tx-1" });
  });

  it("list delegates to listUseCase", async () => {
    mockList.execute.mockResolvedValue([{ id: "w-1" }]);
    const result = await controller.list("user-1");
    expect(mockList.execute).toHaveBeenCalledWith("user-1");
    expect(result).toEqual([{ id: "w-1" }]);
  });

  it("create delegates to createUseCase", async () => {
    const body = { title: "Monitor", price: 2500 };
    mockCreate.execute.mockResolvedValue({ id: "w-1" });
    const result = await controller.create("user-1", body as any);
    expect(mockCreate.execute).toHaveBeenCalledWith("user-1", body);
    expect(result).toEqual({ id: "w-1" });
  });

  it("reorder delegates to reorderUseCase", async () => {
    mockReorder.execute.mockResolvedValue(undefined);
    const result = await controller.reorder("user-1", { orderedIds: ["w-2", "w-1"] });
    expect(mockReorder.execute).toHaveBeenCalledWith("user-1", ["w-2", "w-1"]);
    expect(result).toEqual({ success: true });
  });

  it("update delegates to updateUseCase", async () => {
    const body = { title: "Updated" };
    mockUpdate.execute.mockResolvedValue({ id: "w-1" });
    const result = await controller.update("w-1", "user-1", body);
    expect(mockUpdate.execute).toHaveBeenCalledWith("w-1", "user-1", body);
    expect(result).toEqual({ id: "w-1" });
  });

  it("delete delegates to deleteUseCase", async () => {
    mockDelete.execute.mockResolvedValue(undefined);
    const result = await controller.delete("w-1", "user-1");
    expect(mockDelete.execute).toHaveBeenCalledWith("w-1", "user-1");
    expect(result).toEqual({ success: true });
  });
});
