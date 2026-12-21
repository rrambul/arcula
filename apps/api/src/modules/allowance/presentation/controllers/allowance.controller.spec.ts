import { BadRequestException } from "@nestjs/common";
import { AllowanceController } from "./allowance.controller";

describe("AllowanceController", () => {
  let controller: AllowanceController;
  const mockUseCase = { execute: jest.fn(), executeMany: jest.fn() };

  beforeEach(() => {
    controller = new AllowanceController(mockUseCase as any);
    jest.clearAllMocks();
    mockUseCase.execute.mockResolvedValue({ allowance: 0 });
    mockUseCase.executeMany.mockResolvedValue([]);
  });

  describe("one month", () => {
    it("delegates to the use case with no safety margin by default", async () => {
      await controller.get("user-1", "2026-09");
      expect(mockUseCase.execute).toHaveBeenCalledWith("user-1", "2026-09", 0);
    });

    it("passes a safety margin through", async () => {
      await controller.get("user-1", "2026-09", undefined, "8");
      expect(mockUseCase.execute).toHaveBeenCalledWith("user-1", "2026-09", 8);
    });

    it("rejects a missing month", async () => {
      await expect(controller.get("user-1")).rejects.toThrow(BadRequestException);
      expect(mockUseCase.execute).not.toHaveBeenCalled();
    });

    it("rejects a malformed month", async () => {
      await expect(controller.get("user-1", "9/2026")).rejects.toThrow(BadRequestException);
      await expect(controller.get("user-1", "2026-13")).rejects.toThrow(BadRequestException);
      await expect(controller.get("user-1", "2026-00")).rejects.toThrow(BadRequestException);
    });

    it("rejects an out-of-range margin", async () => {
      await expect(controller.get("user-1", "2026-09", undefined, "-1")).rejects.toThrow(
        BadRequestException,
      );
      await expect(controller.get("user-1", "2026-09", undefined, "51")).rejects.toThrow(
        BadRequestException,
      );
      await expect(controller.get("user-1", "2026-09", undefined, "abc")).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe("several months", () => {
    it("takes a comma-separated list and wraps the answers", async () => {
      mockUseCase.executeMany.mockResolvedValue([{ month: "2026-09" }]);

      const result = await controller.get("user-1", undefined, "2026-09,2026-10", "5");

      expect(mockUseCase.executeMany).toHaveBeenCalledWith("user-1", ["2026-09", "2026-10"], 5);
      expect(result).toEqual({ months: [{ month: "2026-09" }] });
    });

    it("tolerates whitespace around each month", async () => {
      await controller.get("user-1", undefined, " 2026-09 , 2026-10 ");
      expect(mockUseCase.executeMany).toHaveBeenCalledWith("user-1", ["2026-09", "2026-10"], 0);
    });

    it("asks about a repeated month only once", async () => {
      await controller.get("user-1", undefined, "2026-09,2026-09,2026-10");
      expect(mockUseCase.executeMany).toHaveBeenCalledWith("user-1", ["2026-09", "2026-10"], 0);
    });

    it("wins over a month passed alongside it", async () => {
      await controller.get("user-1", "2026-01", "2026-09");
      expect(mockUseCase.executeMany).toHaveBeenCalled();
      expect(mockUseCase.execute).not.toHaveBeenCalled();
    });

    it("rejects a malformed month in the list", async () => {
      await expect(controller.get("user-1", undefined, "2026-09,nope")).rejects.toThrow(
        BadRequestException,
      );
      expect(mockUseCase.executeMany).not.toHaveBeenCalled();
    });

    it("rejects an empty list", async () => {
      await expect(controller.get("user-1", undefined, "")).rejects.toThrow(BadRequestException);
      await expect(controller.get("user-1", undefined, " , ")).rejects.toThrow(BadRequestException);
    });

    it("rejects more months than the horizon allows", async () => {
      const tooMany = Array.from(
        { length: 25 },
        (_, i) => `20${26 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`,
      );
      await expect(controller.get("user-1", undefined, tooMany.join(","))).rejects.toThrow(
        BadRequestException,
      );
    });

    it("accepts exactly the horizon", async () => {
      const exactly = Array.from(
        { length: 24 },
        (_, i) => `20${26 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`,
      );
      await controller.get("user-1", undefined, exactly.join(","));
      expect(mockUseCase.executeMany).toHaveBeenCalled();
    });
  });
});
