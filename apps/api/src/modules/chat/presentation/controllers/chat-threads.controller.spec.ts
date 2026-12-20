import { ChatThreadsController } from "./chat-threads.controller";

describe("ChatThreadsController", () => {
  const list = { execute: jest.fn() };
  const get = { execute: jest.fn() };
  const rename = { execute: jest.fn() };
  const remove = { execute: jest.fn() };
  let controller: ChatThreadsController;

  beforeEach(() => {
    controller = new ChatThreadsController(list as any, get as any, rename as any, remove as any);
    jest.clearAllMocks();
  });

  it("lists the user threads", async () => {
    list.execute.mockReturnValue([]);
    await controller.list("user-1");
    expect(list.execute).toHaveBeenCalledWith("user-1");
  });

  it("gets one thread scoped to the user", async () => {
    await controller.get("thread-1", "user-1");
    expect(get.execute).toHaveBeenCalledWith("thread-1", "user-1");
  });

  it("renames a thread", async () => {
    await controller.rename("thread-1", "user-1", { title: "Trip planning" });
    expect(rename.execute).toHaveBeenCalledWith("thread-1", "user-1", "Trip planning");
  });

  it("deletes a thread and reports success", async () => {
    remove.execute.mockResolvedValue(undefined);
    await expect(controller.delete("thread-1", "user-1")).resolves.toEqual({ success: true });
    expect(remove.execute).toHaveBeenCalledWith("thread-1", "user-1");
  });
});
