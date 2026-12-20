import { CreditCardsController } from "./credit-cards.controller";

describe("CreditCardsController", () => {
  let controller: CreditCardsController;
  const mockList = { execute: jest.fn() };
  const mockCreate = { execute: jest.fn() };
  const mockUpdate = { execute: jest.fn() };
  const mockDelete = { execute: jest.fn() };
  const mockStatements = { execute: jest.fn() };

  beforeEach(() => {
    controller = new CreditCardsController(
      mockList as any,
      mockCreate as any,
      mockUpdate as any,
      mockDelete as any,
      mockStatements as any,
    );
    jest.clearAllMocks();
  });

  it("findAll delegates to listCreditCards", async () => {
    await controller.findAll("user-1");
    expect(mockList.execute).toHaveBeenCalledWith("user-1");
  });

  it("statements delegates to getStatements with the month", async () => {
    await controller.statements("user-1", { month: "2026-06" });
    expect(mockStatements.execute).toHaveBeenCalledWith("user-1", "2026-06");
  });

  it("create delegates to createCreditCard", async () => {
    const body = { name: "Nubank", creditLimit: 10000 };
    await controller.create("user-1", body as any);
    expect(mockCreate.execute).toHaveBeenCalledWith("user-1", body);
  });

  it("update delegates to updateCreditCard", async () => {
    const body = { name: "Updated" };
    await controller.update("user-1", "cc-1", body);
    expect(mockUpdate.execute).toHaveBeenCalledWith("cc-1", "user-1", body);
  });

  it("remove delegates to deleteCreditCard", async () => {
    await controller.remove("user-1", "cc-1");
    expect(mockDelete.execute).toHaveBeenCalledWith("cc-1", "user-1");
  });
});
