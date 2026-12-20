import { PrismaChatThreadRepository } from "./prisma-chat-thread.repository";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaChatThreadRepository", () => {
  let repo: PrismaChatThreadRepository;
  let mockPrisma: any;

  const message = {
    id: "msg-1",
    userId: "user-1",
    threadId: "thread-1",
    role: "ASSISTANT",
    content: "You spent R$1.000.",
    createdAt: new Date("2026-07-02"),
  };

  const record = {
    id: "thread-1",
    userId: "user-1",
    title: "Spending review",
    createdAt: new Date("2026-07-01"),
    updatedAt: new Date("2026-07-02"),
    _count: { messages: 2 },
    messages: [message],
  };

  beforeEach(() => {
    mockPrisma = {
      chatThread: {
        findMany: jest.fn().mockResolvedValue([record]),
        findFirst: jest.fn().mockResolvedValue(record),
        create: jest.fn().mockResolvedValue(record),
        update: jest.fn().mockResolvedValue(record),
        delete: jest.fn().mockResolvedValue(record),
        count: jest.fn().mockResolvedValue(1),
      },
      chatMessage: { createMany: jest.fn() },
      $transaction: jest.fn().mockResolvedValue([]),
    };
    repo = new PrismaChatThreadRepository(new PrismaUnitOfWork(mockPrisma));
  });

  it("lists the user threads newest-first with a message count and preview", async () => {
    const result = await repo.findAllByUserId("user-1");

    const call = mockPrisma.chatThread.findMany.mock.calls[0][0];
    expect(call.where).toEqual({ userId: "user-1" });
    expect(call.orderBy).toEqual({ updatedAt: "desc" });
    // only the newest message is loaded, purely for the list preview
    expect(call.include.messages).toEqual({ orderBy: { createdAt: "desc" }, take: 1 });
    expect(result[0]!.messageCount).toBe(2);
    expect(result[0]!.lastMessage).toBe("You spent R$1.000.");
  });

  it("loads one thread with its messages oldest-first, scoped to the user", async () => {
    const result = await repo.findByIdWithMessages("thread-1", "user-1");

    const call = mockPrisma.chatThread.findFirst.mock.calls[0][0];
    expect(call.where).toEqual({ id: "thread-1", userId: "user-1" });
    expect(call.include.messages).toEqual({ orderBy: { createdAt: "asc" } });
    expect(result?.messages).toHaveLength(1);
  });

  it("returns null when the thread is not the user own", async () => {
    mockPrisma.chatThread.findFirst.mockResolvedValue(null);
    await expect(repo.findByIdWithMessages("thread-1", "user-1")).resolves.toBeNull();
  });

  it("creates a thread", async () => {
    const result = await repo.create({ userId: "user-1", title: "Spending review" });
    expect(mockPrisma.chatThread.create.mock.calls[0][0].data).toEqual({
      userId: "user-1",
      title: "Spending review",
    });
    expect(result.id).toBe("thread-1");
  });

  it("renames a thread scoped to the user", async () => {
    await repo.rename("thread-1", "user-1", "Japan trip");
    const call = mockPrisma.chatThread.update.mock.calls[0][0];
    expect(call.where).toEqual({ id: "thread-1", userId: "user-1" });
    expect(call.data).toEqual({ title: "Japan trip" });
  });

  it("deletes a thread scoped to the user", async () => {
    await repo.delete("thread-1", "user-1");
    expect(mockPrisma.chatThread.delete).toHaveBeenCalledWith({
      where: { id: "thread-1", userId: "user-1" },
    });
  });

  it("appends messages and touches the thread in one transaction", async () => {
    await repo.appendMessages({
      userId: "user-1",
      threadId: "thread-1",
      messages: [
        { role: "USER", content: "hi" },
        { role: "ASSISTANT", content: "hello" },
      ],
    });

    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(mockPrisma.chatMessage.createMany.mock.calls[0][0].data).toEqual([
      { userId: "user-1", threadId: "thread-1", role: "USER", content: "hi" },
      { userId: "user-1", threadId: "thread-1", role: "ASSISTANT", content: "hello" },
    ]);
    expect(mockPrisma.chatThread.update.mock.calls[0][0].where).toEqual({
      id: "thread-1",
      userId: "user-1",
    });
  });

  it("reports whether a thread belongs to the user", async () => {
    await expect(repo.exists("thread-1", "user-1")).resolves.toBe(true);
    mockPrisma.chatThread.count.mockResolvedValue(0);
    await expect(repo.exists("thread-1", "user-1")).resolves.toBe(false);
  });
});
