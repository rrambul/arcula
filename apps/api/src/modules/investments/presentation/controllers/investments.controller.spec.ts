import { BadRequestException } from "@nestjs/common";
import { InvestmentsController } from "./investments.controller";
import { MovementType } from "@arcula/shared-types";

describe("InvestmentsController", () => {
  let controller: InvestmentsController;
  const mockList = { execute: jest.fn() };
  const mockSummary = { execute: jest.fn() };
  const mockCreate = { execute: jest.fn() };
  const mockUpdate = { execute: jest.fn() };
  const mockDelete = { execute: jest.fn() };
  const mockAddMovement = { execute: jest.fn() };
  const mockUpdateMovement = { execute: jest.fn() };
  const mockDeleteMovement = { execute: jest.fn() };

  beforeEach(() => {
    controller = new InvestmentsController(
      mockList as any,
      mockSummary as any,
      mockCreate as any,
      mockUpdate as any,
      mockDelete as any,
      mockAddMovement as any,
      mockUpdateMovement as any,
      mockDeleteMovement as any,
    );
    jest.clearAllMocks();
  });

  it("findAll delegates to listInvestments", async () => {
    await controller.findAll("user-1");
    expect(mockList.execute).toHaveBeenCalledWith("user-1");
  });

  it("getSummary delegates with valid month", async () => {
    mockSummary.execute.mockResolvedValue({ totalActive: 10000 });
    const result = await controller.getSummary("user-1", "2026-05");
    expect(mockSummary.execute).toHaveBeenCalledWith("user-1", "2026-05");
    expect(result).toEqual({ totalActive: 10000 });
  });

  it("getSummary throws BadRequestException for invalid month", async () => {
    await expect(controller.getSummary("user-1", "bad")).rejects.toThrow(BadRequestException);
  });

  it("getSummary throws BadRequestException for empty month", async () => {
    await expect(controller.getSummary("user-1", "")).rejects.toThrow(BadRequestException);
  });

  it("create delegates to createInvestment", async () => {
    const body = { name: "SELIC", amount: 5000 };
    await controller.create("user-1", body as any);
    expect(mockCreate.execute).toHaveBeenCalledWith("user-1", body, "pt-BR");
  });

  it("create normalizes the locale the linked transaction category is created in", async () => {
    const body = { name: "SELIC", amount: 5000 };
    await controller.create("user-1", body as any, "en-US");
    expect(mockCreate.execute).toHaveBeenCalledWith("user-1", body, "en");
  });

  it("addInvestmentMovement delegates to addMovement", async () => {
    const body = { type: MovementType.RESGATE, amount: 1000 };
    await controller.addInvestmentMovement("user-1", "inv-1", body as any);
    expect(mockAddMovement.execute).toHaveBeenCalledWith("inv-1", "user-1", body, "pt-BR");
  });

  it("addContribution delegates to addMovement as an aporte", async () => {
    const body = { amount: 1000 };
    await controller.addContribution("user-1", "inv-1", body as any);
    expect(mockAddMovement.execute).toHaveBeenCalledWith(
      "inv-1",
      "user-1",
      { amount: 1000, type: MovementType.APORTE, recordTransaction: true },
      "pt-BR",
    );
  });

  it("updateInvestmentMovement delegates to updateMovement", async () => {
    const body = { amount: 2000 };
    await controller.updateInvestmentMovement("user-1", "inv-1", "mov-1", body);
    expect(mockUpdateMovement.execute).toHaveBeenCalledWith(
      "inv-1",
      "mov-1",
      "user-1",
      body,
      "pt-BR",
    );
  });

  it("removeInvestmentMovement delegates to deleteMovement", async () => {
    await controller.removeInvestmentMovement("user-1", "inv-1", "mov-1");
    expect(mockDeleteMovement.execute).toHaveBeenCalledWith("inv-1", "mov-1", "user-1");
  });

  it("update delegates to updateInvestment", async () => {
    const body = { name: "Updated" };
    await controller.update("user-1", "inv-1", body);
    expect(mockUpdate.execute).toHaveBeenCalledWith("inv-1", "user-1", body);
  });

  it("remove delegates to deleteInvestment", async () => {
    await controller.remove("user-1", "inv-1");
    expect(mockDelete.execute).toHaveBeenCalledWith("inv-1", "user-1");
  });
});
