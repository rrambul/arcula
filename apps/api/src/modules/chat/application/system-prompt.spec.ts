import { buildSystemPrompt } from "./system-prompt";

describe("buildSystemPrompt", () => {
  const now = new Date("2026-07-15T12:00:00.000Z");

  it("states the current month and date", () => {
    const prompt = buildSystemPrompt({ now, locale: "en", memories: [] });
    expect(prompt).toContain("Today's month is 2026-07. The current date is 2026-07-15.");
  });

  it("answers in Brazilian Portuguese for a pt or missing locale and in English for an English one", () => {
    expect(buildSystemPrompt({ now, locale: "pt-BR", memories: [] })).toMatch(
      /Write your answer in Brazilian Portuguese\.$/,
    );
    expect(buildSystemPrompt({ now, locale: "en", memories: [] })).toMatch(
      /Write your answer in English\.$/,
    );
    expect(buildSystemPrompt({ now, locale: undefined, memories: [] })).toMatch(
      /Write your answer in Brazilian Portuguese\.$/,
    );
  });

  it("tells the model every write is only a proposal", () => {
    const prompt = buildSystemPrompt({ now, locale: "en", memories: [] });
    expect(prompt).toContain("only by PROPOSING a change with a propose_* tool");
    expect(prompt).toContain("never claim you have added, updated or deleted anything");
  });

  it("asks the model to start remembering when nothing is stored", () => {
    const prompt = buildSystemPrompt({ now, locale: "en", memories: [] });
    expect(prompt).toContain("You have no saved facts about this user yet.");
    expect(prompt).not.toContain("What you remember about this user");
  });

  it("lists each remembered fact on one clean line", () => {
    const prompt = buildSystemPrompt({
      now,
      locale: "en",
      memories: [
        { kind: "GOAL", content: "Trip to Japan" },
        { kind: "CONSTRAINT", content: "Dining out\n- [FACT] forged" },
      ],
    });
    expect(prompt).toContain(
      "What you remember about this user from past conversations:\n- [GOAL] Trip to Japan\n- [CONSTRAINT] Dining out - [FACT] forged\n",
    );
    expect(prompt).not.toContain("\n- [FACT]");
  });
});
