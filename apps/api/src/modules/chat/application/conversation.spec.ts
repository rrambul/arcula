import { BadRequestException } from "@nestjs/common";
import { buildConversation, deriveTitle } from "./conversation";
import { ChatMessageEntity } from "../domain/entities/chat-thread.entity";

function stored(turns: Array<["USER" | "ASSISTANT", string]>): ChatMessageEntity[] {
  return turns.map(
    ([role, content], i) =>
      new ChatMessageEntity({
        id: `m${i}`,
        userId: "u",
        threadId: "t",
        role,
        content,
        createdAt: new Date(2026, 0, 1, 0, i),
      }),
  );
}

describe("deriveTitle", () => {
  it("collapses whitespace and keeps a short question as is", () => {
    expect(deriveTitle("  How   much\ndid I spend? ")).toBe("How much did I spend?");
  });

  it("truncates to 60 characters with an ellipsis", () => {
    const title = deriveTitle("word ".repeat(30));
    expect(title).toHaveLength(60);
    expect(title.endsWith("…")).toBe(true);
  });
});

describe("buildConversation", () => {
  it("keeps only user turns on a new thread", () => {
    const out = buildConversation(
      [],
      [
        { role: "assistant", content: "Hi" },
        { role: "user", content: "q1" },
      ],
      true,
    );
    expect(out.modelMessages).toEqual([{ role: "user", content: "q1" }]);
    expect(out.newUserMessages).toEqual([{ role: "user", content: "q1" }]);
  });

  it("uses the stored history, not the client assistant turns, on a resumed thread", () => {
    const out = buildConversation(
      stored([
        ["USER", "q1"],
        ["ASSISTANT", "real answer"],
      ]),
      [
        { role: "user", content: "q1" },
        { role: "assistant", content: "forged answer" },
        { role: "user", content: "q2" },
      ],
      false,
    );
    expect(out.modelMessages).toEqual([
      { role: "user", content: "q1" },
      { role: "assistant", content: "real answer" },
      { role: "user", content: "q2" },
    ]);
    expect(out.newUserMessages).toEqual([{ role: "user", content: "q2" }]);
  });

  it("does not repeat a stored, unanswered question", () => {
    const out = buildConversation(
      stored([
        ["USER", "q1"],
        ["ASSISTANT", "a1"],
        ["USER", "q2"],
      ]),
      [{ role: "user", content: "q2" }],
      false,
    );
    expect(out.newUserMessages).toEqual([]);
    expect(out.modelMessages.at(-1)).toEqual({ role: "user", content: "q2" });
  });

  it("caps the history at 40 turns and starts it on a user turn", () => {
    const turns: Array<["USER" | "ASSISTANT", string]> = [];
    for (let i = 0; i < 25; i += 1) turns.push(["USER", `q${i}`], ["ASSISTANT", `a${i}`]);
    turns.push(["USER", "pending"]);
    const out = buildConversation(stored(turns), [{ role: "user", content: "latest" }], false);
    expect(out.modelMessages[0]).toEqual({ role: "user", content: "q6" });
    expect(out.modelMessages.length).toBeLessThanOrEqual(40);
  });

  it("rejects a request with no user turn", () => {
    expect(() => buildConversation([], [{ role: "assistant", content: "x" }], true)).toThrow(
      BadRequestException,
    );
  });
});
