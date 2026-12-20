import { AssistantMemoriesController } from "./assistant-memories.controller";

describe("AssistantMemoriesController", () => {
  const list = { execute: jest.fn() };
  const create = { execute: jest.fn() };
  const update = { execute: jest.fn() };
  const remove = { execute: jest.fn() };
  let controller: AssistantMemoriesController;

  beforeEach(() => {
    controller = new AssistantMemoriesController(
      list as any,
      create as any,
      update as any,
      remove as any,
    );
    jest.clearAllMocks();
  });

  it("lists what the assistant remembers", async () => {
    list.execute.mockReturnValue([]);
    await controller.list("user-1");
    expect(list.execute).toHaveBeenCalledWith("user-1");
  });

  it("creates a memory the user typed in", async () => {
    const body = { kind: "GOAL" as const, content: "Saving for a trip to Japan" };
    await controller.create("user-1", body);
    expect(create.execute).toHaveBeenCalledWith("user-1", body);
  });

  it("updates a memory", async () => {
    await controller.update("mem-1", "user-1", { content: "Updated" });
    expect(update.execute).toHaveBeenCalledWith("mem-1", "user-1", { content: "Updated" });
  });

  it("deletes a memory and reports success", async () => {
    remove.execute.mockResolvedValue(undefined);
    await expect(controller.delete("mem-1", "user-1")).resolves.toEqual({ success: true });
    expect(remove.execute).toHaveBeenCalledWith("mem-1", "user-1");
  });
});
