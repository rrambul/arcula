import { BadRequestException } from "@nestjs/common";
import { ReviewController } from "./review.controller";
import "reflect-metadata";
import { THROTTLER_LIMIT, THROTTLER_TTL } from "@nestjs/throttler/dist/throttler.constants";

describe("ReviewController", () => {
  let controller: ReviewController;
  const mockUseCase = { execute: jest.fn() };

  beforeEach(() => {
    controller = new ReviewController(mockUseCase as any);
    jest.clearAllMocks();
  });

  it("delegates to the use case with month and locale", async () => {
    mockUseCase.execute.mockResolvedValue({ month: "2026-06", analysis: [], generatedAt: "" });
    await controller.getReview("user-1", "2026-06", "en");
    expect(mockUseCase.execute).toHaveBeenCalledWith("user-1", "2026-06", "en");
  });

  it("rejects a missing month", async () => {
    await expect(controller.getReview("user-1", "" as any)).rejects.toThrow(BadRequestException);
    expect(mockUseCase.execute).not.toHaveBeenCalled();
  });

  it("rejects a malformed month", async () => {
    await expect(controller.getReview("user-1", "2026/06")).rejects.toThrow(BadRequestException);
  });

  it("normalizes the locale before calling the use case", async () => {
    mockUseCase.execute.mockResolvedValue({});
    await controller.getReview("user-1", "2026-06", "en-GB");
    expect(mockUseCase.execute).toHaveBeenLastCalledWith("user-1", "2026-06", "en");
    await controller.getReview("user-1", "2026-06", "xx");
    expect(mockUseCase.execute).toHaveBeenLastCalledWith("user-1", "2026-06", "pt-BR");
  });

  it("is tightly throttled (uncached AI): 2/s and 20/min", () => {
    const handler = ReviewController.prototype.getReview;
    expect(Reflect.getMetadata(THROTTLER_LIMIT + "short", handler)).toBe(2);
    expect(Reflect.getMetadata(THROTTLER_TTL + "short", handler)).toBe(1000);
    expect(Reflect.getMetadata(THROTTLER_LIMIT + "medium", handler)).toBe(20);
    expect(Reflect.getMetadata(THROTTLER_TTL + "medium", handler)).toBe(60_000);
  });
});
