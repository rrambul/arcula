import { CategorizeController } from "./categorize.controller";
import { TransactionType } from "@arcula/shared-types";

describe("CategorizeController", () => {
  let controller: CategorizeController;
  const mockUseCase = { execute: jest.fn() };

  beforeEach(() => {
    controller = new CategorizeController(mockUseCase as any);
    jest.clearAllMocks();
  });

  it("delegates to the use case with the user id and body", async () => {
    const body = { title: "Uber", description: null, type: TransactionType.EXPENSE };
    await controller.suggest("user-1", body);
    expect(mockUseCase.execute).toHaveBeenCalledWith("user-1", body);
  });
});
