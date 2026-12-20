import { BadRequestException } from "@nestjs/common";
import { CommitmentsController } from "./commitments.controller";

describe("CommitmentsController", () => {
  let controller: CommitmentsController;
  const mockUseCase = { execute: jest.fn() };

  beforeEach(() => {
    controller = new CommitmentsController(mockUseCase as any);
    jest.clearAllMocks();
  });

  it("delegates to the use case with the default 6-month horizon", async () => {
    mockUseCase.execute.mockResolvedValue({ months: [] });
    await controller.get("user-1", "2026-06");
    expect(mockUseCase.execute).toHaveBeenCalledWith("user-1", "2026-06", 6);
  });

  it("passes a custom month count through", async () => {
    mockUseCase.execute.mockResolvedValue({ months: [] });
    await controller.get("user-1", "2026-06", "3");
    expect(mockUseCase.execute).toHaveBeenCalledWith("user-1", "2026-06", 3);
  });

  it("rejects a missing from month", async () => {
    await expect(controller.get("user-1", "" as any)).rejects.toThrow(BadRequestException);
    expect(mockUseCase.execute).not.toHaveBeenCalled();
  });

  it("rejects a malformed from month", async () => {
    await expect(controller.get("user-1", "6/2026")).rejects.toThrow(BadRequestException);
  });

  it("rejects an out-of-range month count", async () => {
    await expect(controller.get("user-1", "2026-06", "0")).rejects.toThrow(BadRequestException);
    await expect(controller.get("user-1", "2026-06", "13")).rejects.toThrow(BadRequestException);
    await expect(controller.get("user-1", "2026-06", "abc")).rejects.toThrow(BadRequestException);
  });
});
