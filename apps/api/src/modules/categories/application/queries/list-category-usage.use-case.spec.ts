import { ListCategoryUsageUseCase } from "./list-category-usage.use-case";

describe("ListCategoryUsageUseCase", () => {
  it("answers the DAO's count per category", async () => {
    const usageDao = {
      countByCategory: jest.fn().mockResolvedValue([{ categoryId: "cat-1", transactionCount: 3 }]),
      countForCategory: jest.fn(),
    };
    const useCase = new ListCategoryUsageUseCase(usageDao);

    await expect(useCase.execute("user-1")).resolves.toEqual([
      { categoryId: "cat-1", transactionCount: 3 },
    ]);
    expect(usageDao.countByCategory).toHaveBeenCalledWith("user-1");
  });
});
