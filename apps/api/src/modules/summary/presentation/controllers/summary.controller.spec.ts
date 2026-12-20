import { BadRequestException } from "@nestjs/common";
import { SummaryController } from "./summary.controller";

describe("SummaryController", () => {
  let controller: SummaryController;
  const mockMonthlySummary = { execute: jest.fn() };
  const mockTrendSummary = { execute: jest.fn() };

  beforeEach(() => {
    controller = new SummaryController(mockMonthlySummary as any, mockTrendSummary as any);
    jest.clearAllMocks();
  });

  describe("getSummary", () => {
    it("delegates with valid month", async () => {
      mockMonthlySummary.execute.mockResolvedValue({ income: 5000 });
      const result = await controller.getSummary("user-1", "2026-05");
      expect(mockMonthlySummary.execute).toHaveBeenCalledWith("user-1", "2026-05");
      expect(result).toEqual({ income: 5000 });
    });

    it("throws BadRequestException for invalid month format", async () => {
      await expect(controller.getSummary("user-1", "2026-5")).rejects.toThrow(BadRequestException);
    });

    it("throws BadRequestException for empty month", async () => {
      await expect(controller.getSummary("user-1", "")).rejects.toThrow(BadRequestException);
    });
  });

  describe("getTrend", () => {
    it("delegates with default 6 months when no param", async () => {
      mockTrendSummary.execute.mockResolvedValue([]);
      const result = await controller.getTrend("user-1", undefined);
      expect(mockTrendSummary.execute).toHaveBeenCalledWith("user-1", 6);
      expect(result).toEqual([]);
    });

    it("delegates with provided month count", async () => {
      mockTrendSummary.execute.mockResolvedValue([]);
      await controller.getTrend("user-1", "12");
      expect(mockTrendSummary.execute).toHaveBeenCalledWith("user-1", 12);
    });

    it("throws BadRequestException for months > 24", async () => {
      await expect(controller.getTrend("user-1", "25")).rejects.toThrow(BadRequestException);
    });

    it("throws BadRequestException for months < 1", async () => {
      await expect(controller.getTrend("user-1", "0")).rejects.toThrow(BadRequestException);
    });

    it("throws BadRequestException for non-numeric months", async () => {
      await expect(controller.getTrend("user-1", "abc")).rejects.toThrow(BadRequestException);
    });
  });
});
