import { PurchaseListsController } from "./purchase-lists.controller";

describe("PurchaseListsController", () => {
  const useCases = {
    list: { execute: jest.fn() },
    get: { execute: jest.fn() },
    create: { execute: jest.fn() },
    update: { execute: jest.fn() },
    delete: { execute: jest.fn() },
    createItem: { execute: jest.fn() },
    updateItem: { execute: jest.fn() },
    deleteItem: { execute: jest.fn() },
    reorderItems: { execute: jest.fn() },
    setItemsBought: { execute: jest.fn() },
    plan: { execute: jest.fn() },
  };
  const view = { id: "list-1", items: [], total: 0 };
  let controller: PurchaseListsController;

  beforeEach(() => {
    jest.clearAllMocks();
    for (const useCase of Object.values(useCases)) useCase.execute.mockResolvedValue(view);
    controller = new PurchaseListsController(
      useCases.list as any,
      useCases.get as any,
      useCases.create as any,
      useCases.update as any,
      useCases.delete as any,
      useCases.createItem as any,
      useCases.updateItem as any,
      useCases.deleteItem as any,
      useCases.reorderItems as any,
      useCases.setItemsBought as any,
      useCases.plan as any,
    );
  });

  it("list delegates to the list use case", async () => {
    useCases.list.execute.mockResolvedValue([view]);
    expect(await controller.list("user-1")).toEqual([view]);
    expect(useCases.list.execute).toHaveBeenCalledWith("user-1");
  });

  it("get delegates to the get use case", async () => {
    expect(await controller.get("list-1", "user-1")).toBe(view);
    expect(useCases.get.execute).toHaveBeenCalledWith("list-1", "user-1");
  });

  it("create delegates to the create use case", async () => {
    const body = { name: "Party supplies" };
    expect(await controller.create("user-1", body)).toBe(view);
    expect(useCases.create.execute).toHaveBeenCalledWith("user-1", body);
  });

  it("update delegates to the update use case", async () => {
    const body = { name: "Birthday" };
    expect(await controller.update("list-1", "user-1", body)).toBe(view);
    expect(useCases.update.execute).toHaveBeenCalledWith("list-1", "user-1", body);
  });

  it("delete delegates to the delete use case", async () => {
    expect(await controller.delete("list-1", "user-1")).toEqual({ success: true });
    expect(useCases.delete.execute).toHaveBeenCalledWith("list-1", "user-1");
  });

  it("createItem delegates to the create-item use case", async () => {
    const body = { name: "Cups", unitPrice: 2.5, quantity: 1, bought: false };
    expect(await controller.createItem("list-1", "user-1", body)).toBe(view);
    expect(useCases.createItem.execute).toHaveBeenCalledWith("list-1", "user-1", body);
  });

  it("reorderItems delegates the ordered ids", async () => {
    expect(await controller.reorderItems("list-1", "user-1", { orderedIds: ["b", "a"] })).toBe(
      view,
    );
    expect(useCases.reorderItems.execute).toHaveBeenCalledWith("list-1", "user-1", ["b", "a"]);
  });

  it("setItemsBought delegates the flag for the whole list", async () => {
    expect(await controller.setItemsBought("list-1", "user-1", { bought: true })).toBe(view);
    expect(useCases.setItemsBought.execute).toHaveBeenCalledWith("list-1", "user-1", true);
  });

  it("updateItem delegates to the update-item use case", async () => {
    const body = { bought: true };
    expect(await controller.updateItem("list-1", "item-1", "user-1", body)).toBe(view);
    expect(useCases.updateItem.execute).toHaveBeenCalledWith("list-1", "item-1", "user-1", body);
  });

  it("deleteItem returns the updated list", async () => {
    expect(await controller.deleteItem("list-1", "item-1", "user-1")).toBe(view);
    expect(useCases.deleteItem.execute).toHaveBeenCalledWith("list-1", "item-1", "user-1");
  });

  it("plan delegates to the plan use case", async () => {
    const body = {
      plannedDate: new Date("2026-12-01"),
      category: "SHORT_TERM" as const,
      tier: "ESSENTIAL" as const,
    };
    expect(await controller.plan("list-1", "user-1", body)).toBe(view);
    expect(useCases.plan.execute).toHaveBeenCalledWith("list-1", "user-1", body);
  });
});
