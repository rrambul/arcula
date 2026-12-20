import { ReceiptsController } from "./receipts.controller";
import "reflect-metadata";
import { THROTTLER_LIMIT, THROTTLER_TTL } from "@nestjs/throttler/dist/throttler.constants";

describe("ReceiptsController", () => {
  let controller: ReceiptsController;
  const mockUseCase = { execute: jest.fn() };

  beforeEach(() => {
    controller = new ReceiptsController(mockUseCase as any);
    jest.clearAllMocks();
  });

  it("delegates the image to the use case scoped to the user", async () => {
    const body = { image: "BASE64", mediaType: "image/png" as const };
    mockUseCase.execute.mockReturnValue({ merchant: null });
    await controller.scan("user-1", body);
    expect(mockUseCase.execute).toHaveBeenCalledWith("user-1", body);
  });

  it("is tightly throttled (uncached AI): 2/s and 20/min", () => {
    const handler = ReceiptsController.prototype.scan;
    expect(Reflect.getMetadata(THROTTLER_LIMIT + "short", handler)).toBe(2);
    expect(Reflect.getMetadata(THROTTLER_TTL + "short", handler)).toBe(1000);
    expect(Reflect.getMetadata(THROTTLER_LIMIT + "medium", handler)).toBe(20);
    expect(Reflect.getMetadata(THROTTLER_TTL + "medium", handler)).toBe(60_000);
  });
});
