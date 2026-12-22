import { CategoriesController } from "./categories.controller";

describe("CategoriesController", () => {
  let controller: CategoriesController;
  const mockListCategories = { execute: jest.fn() };
  const mockCreateCategory = { execute: jest.fn() };
  const mockUpdateCategory = { execute: jest.fn() };
  const mockDeleteCategory = { execute: jest.fn() };
  const mockSeedDefaults = { execute: jest.fn() };
  const mockListUsage = { execute: jest.fn() };

  beforeEach(() => {
    controller = new CategoriesController(
      mockListCategories as any,
      mockCreateCategory as any,
      mockUpdateCategory as any,
      mockDeleteCategory as any,
      mockSeedDefaults as any,
      mockListUsage as any,
    );
    jest.clearAllMocks();
  });

  it("findAll seeds defaults then lists categories", async () => {
    mockSeedDefaults.execute.mockResolvedValue(undefined);
    mockListCategories.execute.mockResolvedValue([{ id: "cat-1" }]);

    const result = await controller.findAll("user-1");

    expect(mockSeedDefaults.execute).toHaveBeenCalledWith("user-1", undefined);
    expect(mockListCategories.execute).toHaveBeenCalledWith("user-1", undefined);
    expect(result).toEqual([{ id: "cat-1" }]);
  });

  it("findAll seeds in the browser's language and renames nothing without ?locale=", async () => {
    await controller.findAll("user-1", "en-US,en;q=0.9");
    expect(mockSeedDefaults.execute).toHaveBeenCalledWith("user-1", "en-US");
    expect(mockListCategories.execute).toHaveBeenCalledWith("user-1", undefined);
  });

  it("findAll seeds and names in the app's language when ?locale= is given", async () => {
    await controller.findAll("user-1", "en-US,en;q=0.9", "pt-BR");
    expect(mockSeedDefaults.execute).toHaveBeenCalledWith("user-1", "pt-BR");
    expect(mockListCategories.execute).toHaveBeenCalledWith("user-1", "pt-BR");
  });

  it("create delegates to createCategory use case", async () => {
    const body = { name: "Food", type: "EXPENSE" as any, icon: null, color: null };
    await controller.create("user-1", body);
    expect(mockCreateCategory.execute).toHaveBeenCalledWith("user-1", body);
  });

  it("update delegates to updateCategory use case", async () => {
    const body = { name: "Updated" };
    await controller.update("user-1", "cat-1", body);
    expect(mockUpdateCategory.execute).toHaveBeenCalledWith("cat-1", "user-1", body);
  });

  it("remove delegates to deleteCategory use case", async () => {
    await controller.remove("user-1", "cat-1");
    expect(mockDeleteCategory.execute).toHaveBeenCalledWith("cat-1", "user-1", undefined);
  });

  it("remove passes the category to move the transactions to", async () => {
    await controller.remove("user-1", "cat-1", "cat-2");
    expect(mockDeleteCategory.execute).toHaveBeenCalledWith("cat-1", "user-1", "cat-2");
  });

  it("usage delegates to the usage query", async () => {
    mockListUsage.execute.mockResolvedValue([{ categoryId: "cat-1", transactionCount: 2 }]);
    await expect(controller.usage("user-1")).resolves.toEqual([
      { categoryId: "cat-1", transactionCount: 2 },
    ]);
    expect(mockListUsage.execute).toHaveBeenCalledWith("user-1");
  });
});
