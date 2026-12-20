import { ChatMessageMapper, ChatThreadMapper, AssistantMemoryMapper } from "./chat.mapper";

/**
 * The Prisma -> domain boundary for chat. `messageCount` and `lastMessage` are
 * derived here rather than stored, so the thread list reads whatever this
 * decides — including when Prisma returned no `_count` and no messages.
 */
describe("ChatMessageMapper", () => {
  const raw = {
    id: "m-1",
    userId: "user-1",
    threadId: "t-1",
    role: "ASSISTANT",
    content: "Here is your summary.",
    createdAt: new Date("2026-06-01T10:00:00Z"),
  };

  it("maps every field onto the entity", () => {
    const entity = ChatMessageMapper.toDomain(raw);

    expect(entity.id).toBe("m-1");
    expect(entity.userId).toBe("user-1");
    expect(entity.threadId).toBe("t-1");
    expect(entity.role).toBe("ASSISTANT");
    expect(entity.content).toBe("Here is your summary.");
    expect(entity.createdAt).toEqual(new Date("2026-06-01T10:00:00Z"));
    expect(entity.toPlain()).toEqual(raw);
  });

  it("treats anything that is not ASSISTANT as a user message", () => {
    expect(ChatMessageMapper.toDomain({ ...raw, role: "USER" }).role).toBe("USER");
    expect(ChatMessageMapper.toDomain({ ...raw, role: "SYSTEM" }).role).toBe("USER");
    expect(ChatMessageMapper.toDomain({ ...raw, role: "assistant" }).role).toBe("USER");
  });

  it("hands back a copy from toPlain so callers cannot mutate the entity", () => {
    const entity = ChatMessageMapper.toDomain(raw);
    entity.toPlain().content = "tampered";

    expect(entity.content).toBe("Here is your summary.");
  });
});

describe("ChatThreadMapper", () => {
  const base = {
    id: "t-1",
    userId: "user-1",
    title: "Where did my money go?",
    createdAt: new Date("2026-06-01T09:00:00Z"),
    updatedAt: new Date("2026-06-01T11:00:00Z"),
  };

  const message = (id: string, content: string, role = "USER") => ({
    id,
    userId: "user-1",
    threadId: "t-1",
    role,
    content,
    createdAt: new Date("2026-06-01T10:00:00Z"),
  });

  it("derives the preview from the last message and prefers the Prisma _count", () => {
    const entity = ChatThreadMapper.toDomain({
      ...base,
      messages: [message("m-1", "first"), message("m-2", "last one", "ASSISTANT")],
      _count: { messages: 42 },
    });

    expect(entity.lastMessage).toBe("last one");
    // _count reflects the whole thread; `messages` may be a truncated window.
    expect(entity.messageCount).toBe(42);
    expect(entity.messages).toHaveLength(2);
    expect(entity.messages[1]!.role).toBe("ASSISTANT");
  });

  it("falls back to counting the loaded messages when Prisma sent no _count", () => {
    const entity = ChatThreadMapper.toDomain({
      ...base,
      messages: [message("m-1", "only"), message("m-2", "two")],
    });

    expect(entity.messageCount).toBe(2);
    expect(entity.lastMessage).toBe("two");
  });

  it("reports an empty thread as zero messages and no preview, not a crash", () => {
    const entity = ChatThreadMapper.toDomain(base);

    expect(entity.messages).toEqual([]);
    expect(entity.messageCount).toBe(0);
    expect(entity.lastMessage).toBeNull();
  });

  it("keeps a zero _count rather than substituting the loaded length", () => {
    const entity = ChatThreadMapper.toDomain({ ...base, messages: [], _count: { messages: 0 } });

    expect(entity.messageCount).toBe(0);
  });

  it("exposes the thread identity and timestamps", () => {
    const entity = ChatThreadMapper.toDomain(base);

    expect(entity.id).toBe("t-1");
    expect(entity.userId).toBe("user-1");
    expect(entity.title).toBe("Where did my money go?");
    expect(entity.createdAt).toEqual(base.createdAt);
    expect(entity.updatedAt).toEqual(base.updatedAt);
    expect(entity.toPlain()).toMatchObject({ id: "t-1", title: "Where did my money go?" });
  });

  it("leaves the messages out of toPlain, which carries props only", () => {
    const entity = ChatThreadMapper.toDomain({ ...base, messages: [message("m-1", "hi")] });

    expect(entity.toPlain()).not.toHaveProperty("messages");
  });
});

describe("AssistantMemoryMapper", () => {
  const raw = {
    id: "mem-1",
    userId: "user-1",
    kind: "GOAL",
    content: "Wants to buy an apartment by 2028",
    sourceThreadId: "t-1",
    createdAt: new Date("2026-06-01T09:00:00Z"),
    updatedAt: new Date("2026-06-02T09:00:00Z"),
  };

  it("maps every field onto the entity", () => {
    const entity = AssistantMemoryMapper.toDomain(raw);

    expect(entity.id).toBe("mem-1");
    expect(entity.userId).toBe("user-1");
    expect(entity.kind).toBe("GOAL");
    expect(entity.content).toBe("Wants to buy an apartment by 2028");
    expect(entity.sourceThreadId).toBe("t-1");
    expect(entity.createdAt).toEqual(raw.createdAt);
    expect(entity.updatedAt).toEqual(raw.updatedAt);
  });

  it("keeps a null sourceThreadId, which marks a fact the user wrote by hand", () => {
    expect(
      AssistantMemoryMapper.toDomain({ ...raw, sourceThreadId: null }).sourceThreadId,
    ).toBeNull();
  });

  it("round-trips through toPlain", () => {
    expect(AssistantMemoryMapper.toDomain(raw).toPlain()).toEqual(raw);
  });
});
