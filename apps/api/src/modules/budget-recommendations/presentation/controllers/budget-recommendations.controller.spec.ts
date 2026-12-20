import { BadRequestException } from "@nestjs/common";
import { BudgetRecommendationsController } from "./budget-recommendations.controller";
import "reflect-metadata";
import { THROTTLER_LIMIT, THROTTLER_TTL } from "@nestjs/throttler/dist/throttler.constants";

describe("BudgetRecommendationsController", () => {
  let controller: BudgetRecommendationsController;
  const mockUseCase = { execute: jest.fn() };

  beforeEach(() => {
    controller = new BudgetRecommendationsController(mockUseCase as any);
    jest.clearAllMocks();
  });

  it("delegates to the use case with month and locale", async () => {
    mockUseCase.execute.mockResolvedValue({ recommendations: [] });
    await controller.get("user-1", "2026-06", "en");
    expect(mockUseCase.execute).toHaveBeenCalledWith("user-1", "2026-06", "en");
  });

  it("rejects a missing month", async () => {
    await expect(controller.get("user-1", "" as any)).rejects.toThrow(BadRequestException);
    expect(mockUseCase.execute).not.toHaveBeenCalled();
  });

  it("rejects a malformed month", async () => {
    await expect(controller.get("user-1", "2026")).rejects.toThrow(BadRequestException);
  });

  it("normalizes the locale before calling the use case", async () => {
    mockUseCase.execute.mockResolvedValue({});
    await controller.get("user-1", "2026-06", "en-US");
    expect(mockUseCase.execute).toHaveBeenLastCalledWith("user-1", "2026-06", "en");
    await controller.get("user-1", "2026-06", "klingon");
    expect(mockUseCase.execute).toHaveBeenLastCalledWith("user-1", "2026-06", "pt-BR");
    await controller.get("user-1", "2026-06");
    expect(mockUseCase.execute).toHaveBeenLastCalledWith("user-1", "2026-06", "pt-BR");
  });

  it("is throttled to 30 requests per minute (server-side cached AI)", () => {
    const handler = BudgetRecommendationsController.prototype.get;
    expect(Reflect.getMetadata(THROTTLER_LIMIT + "medium", handler)).toBe(30);
    expect(Reflect.getMetadata(THROTTLER_TTL + "medium", handler)).toBe(60_000);
  });
});
