import { BadRequestException } from "@nestjs/common";
import { InsightsController } from "./insights.controller";
import "reflect-metadata";
import { THROTTLER_LIMIT, THROTTLER_TTL } from "@nestjs/throttler/dist/throttler.constants";

describe("InsightsController", () => {
  let controller: InsightsController;
  const mockUseCase = { execute: jest.fn() };

  beforeEach(() => {
    controller = new InsightsController(mockUseCase as any);
    jest.clearAllMocks();
  });

  it("delegates to the use case with month and locale", async () => {
    mockUseCase.execute.mockResolvedValue({ month: "2026-06", insights: [], generatedAt: "" });
    await controller.getInsights("user-1", "2026-06", "en");
    expect(mockUseCase.execute).toHaveBeenCalledWith("user-1", "2026-06", "en");
  });

  it("rejects a missing month", async () => {
    await expect(controller.getInsights("user-1", "" as any)).rejects.toThrow(BadRequestException);
    expect(mockUseCase.execute).not.toHaveBeenCalled();
  });

  it("rejects a malformed month", async () => {
    await expect(controller.getInsights("user-1", "2026/06")).rejects.toThrow(BadRequestException);
  });

  it("normalizes the locale before calling the use case", async () => {
    mockUseCase.execute.mockResolvedValue({});
    await controller.getInsights("user-1", "2026-06", "en-US");
    expect(mockUseCase.execute).toHaveBeenLastCalledWith("user-1", "2026-06", "en");
    await controller.getInsights("user-1", "2026-06", "klingon");
    expect(mockUseCase.execute).toHaveBeenLastCalledWith("user-1", "2026-06", "pt-BR");
    await controller.getInsights("user-1", "2026-06");
    expect(mockUseCase.execute).toHaveBeenLastCalledWith("user-1", "2026-06", "pt-BR");
  });

  it("is throttled to 30 requests per minute (server-side cached AI)", () => {
    const handler = InsightsController.prototype.getInsights;
    expect(Reflect.getMetadata(THROTTLER_LIMIT + "medium", handler)).toBe(30);
    expect(Reflect.getMetadata(THROTTLER_TTL + "medium", handler)).toBe(60_000);
  });
});
