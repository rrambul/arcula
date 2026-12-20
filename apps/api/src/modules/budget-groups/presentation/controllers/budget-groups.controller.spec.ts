import { BudgetGroupsController } from "./budget-groups.controller";

describe("BudgetGroupsController", () => {
  let controller: BudgetGroupsController;
  const mockList = { execute: jest.fn() };
  const mockCreate = { execute: jest.fn() };
  const mockUpdate = { execute: jest.fn() };
  const mockDelete = { execute: jest.fn() };
  const mockAssign = { execute: jest.fn() };
  const mockAssignInvestments = { execute: jest.fn() };
  const mockAssignFunds = { execute: jest.fn() };
  const mockListTargets = { execute: jest.fn() };
  const mockSetTarget = { execute: jest.fn() };
  const mockResetTarget = { execute: jest.fn() };

  beforeEach(() => {
    controller = new BudgetGroupsController(
      mockList as any,
      mockCreate as any,
      mockUpdate as any,
      mockDelete as any,
      mockAssign as any,
      mockAssignInvestments as any,
      mockAssignFunds as any,
      mockListTargets as any,
      mockSetTarget as any,
      mockResetTarget as any,
    );
    jest.clearAllMocks();
  });

  it("findAll delegates to listBudgetGroups", async () => {
    await controller.findAll("user-1");
    expect(mockList.execute).toHaveBeenCalledWith("user-1");
  });

  it("create delegates to createBudgetGroup", async () => {
    const body = { name: "Fixed", monthlyTarget: 10000 } as any;
    await controller.create("user-1", body);
    expect(mockCreate.execute).toHaveBeenCalledWith("user-1", body);
  });

  it("update delegates to updateBudgetGroup", async () => {
    const body = { name: "Renamed" } as any;
    await controller.update("user-1", "bg-1", body);
    expect(mockUpdate.execute).toHaveBeenCalledWith("bg-1", "user-1", body);
  });

  it("remove delegates to deleteBudgetGroup", async () => {
    await controller.remove("user-1", "bg-1");
    expect(mockDelete.execute).toHaveBeenCalledWith("bg-1", "user-1");
  });

  it("categories delegates to assignCategories", async () => {
    const body = { categoryIds: ["cat-1"] } as any;
    await controller.categories("user-1", "bg-1", body);
    expect(mockAssign.execute).toHaveBeenCalledWith("bg-1", "user-1", body);
  });

  it("investments delegates to assignInvestments", async () => {
    const body = { investmentIds: ["inv-1"] } as any;
    await controller.investments("user-1", "bg-1", body);
    expect(mockAssignInvestments.execute).toHaveBeenCalledWith("bg-1", "user-1", body);
  });

  it("funds delegates to assignFunds", async () => {
    const body = { fundIds: ["fund-1"] } as any;
    await controller.funds("user-1", "bg-1", body);
    expect(mockAssignFunds.execute).toHaveBeenCalledWith("bg-1", "user-1", body);
  });

  it("monthlyTargets delegates to listMonthlyTargets for a valid month", async () => {
    await controller.monthlyTargets("user-1", "2026-07");
    expect(mockListTargets.execute).toHaveBeenCalledWith("user-1", "2026-07");
  });

  it("monthlyTargets rejects a malformed month", () => {
    expect(() => controller.monthlyTargets("user-1", "2026/07")).toThrow();
    expect(mockListTargets.execute).not.toHaveBeenCalled();
  });

  it("setTarget delegates to setMonthlyTarget", async () => {
    const body = { month: "2026-07", amount: 1200 } as any;
    await controller.setTarget("user-1", "bg-1", body);
    expect(mockSetTarget.execute).toHaveBeenCalledWith("bg-1", "user-1", body);
  });

  it("resetTarget delegates to deleteMonthlyTarget for a valid month", async () => {
    await controller.resetTarget("user-1", "bg-1", "2026-07");
    expect(mockResetTarget.execute).toHaveBeenCalledWith("bg-1", "user-1", "2026-07");
  });

  it("resetTarget rejects a malformed month", () => {
    expect(() => controller.resetTarget("user-1", "bg-1", "bad")).toThrow();
    expect(mockResetTarget.execute).not.toHaveBeenCalled();
  });
});
