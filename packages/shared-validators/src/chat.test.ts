import { describe, it, expect } from "vitest";
import {
  chatMessageSchema,
  chatRequestSchema,
  renameChatThreadSchema,
  createAssistantMemorySchema,
  updateAssistantMemorySchema,
} from "./chat";

describe("chatMessageSchema", () => {
  it("accepts a user message", () => {
    expect(chatMessageSchema.parse({ role: "user", content: "hi" })).toEqual({
      role: "user",
      content: "hi",
    });
  });

  it("accepts an assistant message", () => {
    expect(chatMessageSchema.parse({ role: "assistant", content: "hello" }).role).toBe("assistant");
  });

  it("rejects an unknown role", () => {
    expect(() => chatMessageSchema.parse({ role: "system", content: "x" })).toThrow();
  });

  it("rejects empty content", () => {
    expect(() => chatMessageSchema.parse({ role: "user", content: "" })).toThrow();
  });

  it("rejects content over 2000 chars", () => {
    expect(() => chatMessageSchema.parse({ role: "user", content: "x".repeat(2001) })).toThrow();
  });
});

describe("chatRequestSchema", () => {
  const msg = { role: "user" as const, content: "hi" };

  it("accepts 1 to 40 messages", () => {
    expect(chatRequestSchema.parse({ messages: [msg] }).messages).toHaveLength(1);
    expect(chatRequestSchema.parse({ messages: Array(40).fill(msg) }).messages).toHaveLength(40);
  });

  it("rejects an empty messages array", () => {
    expect(() => chatRequestSchema.parse({ messages: [] })).toThrow();
  });

  it("rejects more than 40 messages", () => {
    expect(() => chatRequestSchema.parse({ messages: Array(41).fill(msg) })).toThrow();
  });

  it("rejects a malformed message inside the array", () => {
    expect(() => chatRequestSchema.parse({ messages: [{ role: "user", content: "" }] })).toThrow();
  });
});

describe("chatRequestSchema threadId", () => {
  const msg = { role: "user" as const, content: "hi" };

  it("accepts a request without a thread id (new conversation)", () => {
    expect(chatRequestSchema.parse({ messages: [msg] }).threadId).toBeUndefined();
  });

  it("accepts a uuid thread id", () => {
    const threadId = "3f2504e0-4f89-11d3-9a0c-0305e82c3301";
    expect(chatRequestSchema.parse({ messages: [msg], threadId }).threadId).toBe(threadId);
  });

  it("rejects a thread id that is not a uuid", () => {
    expect(() => chatRequestSchema.parse({ messages: [msg], threadId: "nope" })).toThrow();
  });
});

describe("renameChatThreadSchema", () => {
  it("trims the title", () => {
    expect(renameChatThreadSchema.parse({ title: "  Japan trip  " }).title).toBe("Japan trip");
  });

  it("rejects a blank title", () => {
    expect(() => renameChatThreadSchema.parse({ title: "   " })).toThrow();
  });

  it("rejects a title over 120 chars", () => {
    expect(() => renameChatThreadSchema.parse({ title: "x".repeat(121) })).toThrow();
  });
});

describe("createAssistantMemorySchema", () => {
  it("accepts each memory kind", () => {
    for (const kind of ["GOAL", "PREFERENCE", "FACT", "CONSTRAINT"] as const) {
      expect(createAssistantMemorySchema.parse({ kind, content: "Saving up" }).kind).toBe(kind);
    }
  });

  it("rejects an unknown kind", () => {
    expect(() => createAssistantMemorySchema.parse({ kind: "WHATEVER", content: "abc" })).toThrow();
  });

  it("trims the content and rejects anything under 3 chars", () => {
    expect(createAssistantMemorySchema.parse({ kind: "FACT", content: "  abc  " }).content).toBe(
      "abc",
    );
    expect(() => createAssistantMemorySchema.parse({ kind: "FACT", content: "ab" })).toThrow();
  });

  it("rejects content over 300 chars", () => {
    expect(() =>
      createAssistantMemorySchema.parse({ kind: "FACT", content: "x".repeat(301) }),
    ).toThrow();
  });
});

describe("updateAssistantMemorySchema", () => {
  it("accepts a partial update", () => {
    expect(updateAssistantMemorySchema.parse({ content: "Updated" })).toEqual({
      content: "Updated",
    });
    expect(updateAssistantMemorySchema.parse({ kind: "GOAL" })).toEqual({ kind: "GOAL" });
  });

  it("rejects an empty update", () => {
    expect(() => updateAssistantMemorySchema.parse({})).toThrow();
  });
});
