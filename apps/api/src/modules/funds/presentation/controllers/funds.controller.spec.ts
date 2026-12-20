import { BadRequestException } from "@nestjs/common";
import { FundsController } from "./funds.controller";

describe("FundsController", () => {
  let controller: FundsController;
  const mockList = { execute: jest.fn() };
  const mockSummary = { execute: jest.fn() };
  const mockCreate = { execute: jest.fn() };
  const mockUpdate = { execute: jest.fn() };
  const mockDelete = { execute: jest.fn() };
  const mockContribution = { execute: jest.fn() };

  beforeEach(() => {
    controller = new FundsController(
      mockList as any,
      mockSummary as any,
      mockCreate as any,
      mockUpdate as any,
      mockDelete as any,
      mockContribution as any,
    );
    jest.clearAllMocks();
  });

  it("findAll delegates to listFunds", async () => {
    await controller.findAll("user-1");
    expect(mockList.execute).toHaveBeenCalledWith("user-1");
  });

  it("getSummary delegates with valid month", async () => {
    mockSummary.execute.mockResolvedValue({ total: 5000 });
    const result = await controller.getSummary("user-1", "2026-05");
    expect(mockSummary.execute).toHaveBeenCalledWith("user-1", "2026-05");
    expect(result).toEqual({ total: 5000 });
  });

  it("getSummary throws BadRequestException for invalid month", async () => {
    await expect(controller.getSummary("user-1", "invalid")).rejects.toThrow(BadRequestException);
  });

  it("getSummary throws BadRequestException for empty month", async () => {
    await expect(controller.getSummary("user-1", "")).rejects.toThrow(BadRequestException);
  });

  it("create delegates to createFund", async () => {
    const body = { name: "Fund", amount: 1000 };
    await controller.create("user-1", body as any);
    expect(mockCreate.execute).toHaveBeenCalledWith("user-1", body, "pt-BR");
  });

  it("create normalizes the locale the linked transaction category is created in", async () => {
    const body = { name: "Fund", amount: 1000 };
    await controller.create("user-1", body as any, "en");
    expect(mockCreate.execute).toHaveBeenCalledWith("user-1", body, "en");
  });

  it("createContribution delegates to addContribution", async () => {
    const body = { amount: 500, date: new Date() };
    await controller.createContribution("user-1", "fund-1", body as any);
    expect(mockContribution.execute).toHaveBeenCalledWith("fund-1", "user-1", body, "pt-BR");
  });

  it("update delegates to updateFund", async () => {
    const body = { name: "Updated" };
    await controller.update("user-1", "fund-1", body);
    expect(mockUpdate.execute).toHaveBeenCalledWith("fund-1", "user-1", body);
  });

  it("remove delegates to deleteFund", async () => {
    await controller.remove("user-1", "fund-1");
    expect(mockDelete.execute).toHaveBeenCalledWith("fund-1", "user-1");
  });
});
