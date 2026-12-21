import { NotFoundException } from "@nestjs/common";
import { ListAssistantMemoriesUseCase } from "./queries/list-assistant-memories.use-case";
import { CreateAssistantMemoryUseCase } from "./commands/create-assistant-memory.use-case";
import { UpdateAssistantMemoryUseCase } from "./commands/update-assistant-memory.use-case";
import { DeleteAssistantMemoryUseCase } from "./commands/delete-assistant-memory.use-case";
import { AssistantMemoryEntity } from "../domain/entities/assistant-memory.entity";

const createdAt = new Date("2026-07-01T10:00:00.000Z");
const updatedAt = new Date("2026-07-02T10:00:00.000Z");

function makeMemory(
  overrides: Partial<{ id: string; content: string; sourceThreadId: string | null }> = {},
) {
  return new AssistantMemoryEntity({
    id: overrides.id ?? "mem-1",
    userId: "user-1",
    kind: "GOAL",
    content: overrides.content ?? "Saving for a trip to Japan",
    sourceThreadId: overrides.sourceThreadId ?? null,
    createdAt,
    updatedAt,
  });
}

describe("assistant memory use cases", () => {
  let repo: any;

  beforeEach(() => {
    repo = {
      findAllByUserId: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn().mockResolvedValue(true),
      pruneToLimit: jest.fn().mockResolvedValue(undefined),
    };
  });

  describe("ListAssistantMemoriesUseCase", () => {
    it("returns memories with ISO dates", async () => {
      repo.findAllByUserId.mockResolvedValue([makeMemory({ sourceThreadId: "thread-1" })]);
      const result = await new ListAssistantMemoriesUseCase(repo).execute("user-1");

      expect(result).toEqual([
        {
          id: "mem-1",
          kind: "GOAL",
          content: "Saving for a trip to Japan",
          sourceThreadId: "thread-1",
          createdAt: createdAt.toISOString(),
          updatedAt: updatedAt.toISOString(),
        },
      ]);
    });
  });

  describe("CreateAssistantMemoryUseCase", () => {
    it("stores a hand-written memory with no source thread and prunes to the cap", async () => {
      repo.create.mockResolvedValue(makeMemory());
      const result = await new CreateAssistantMemoryUseCase(repo).execute("user-1", {
        kind: "GOAL",
        content: "Saving for a trip to Japan",
      });

      expect(repo.create).toHaveBeenCalledWith({
        userId: "user-1",
        kind: "GOAL",
        content: "Saving for a trip to Japan",
        sourceThreadId: null,
      });
      expect(repo.pruneToLimit).toHaveBeenCalledWith("user-1", 40);
      expect(result.id).toBe("mem-1");
    });
  });

  describe("UpdateAssistantMemoryUseCase", () => {
    it("updates a memory the user owns", async () => {
      repo.findAllByUserId.mockResolvedValue([makeMemory()]);
      repo.update.mockResolvedValue(makeMemory({ content: "Updated" }));
      const result = await new UpdateAssistantMemoryUseCase(repo).execute("mem-1", "user-1", {
        content: "Updated",
      });

      expect(repo.update).toHaveBeenCalledWith("mem-1", "user-1", { content: "Updated" });
      expect(result.content).toBe("Updated");
    });

    it("throws for a memory belonging to someone else", async () => {
      repo.findAllByUserId.mockResolvedValue([makeMemory({ id: "mem-other" })]);
      await expect(
        new UpdateAssistantMemoryUseCase(repo).execute("mem-1", "user-1", { content: "x" }),
      ).rejects.toThrow(NotFoundException);
      expect(repo.update).not.toHaveBeenCalled();
    });
  });

  describe("DeleteAssistantMemoryUseCase", () => {
    it("forgets a memory the user owns", async () => {
      repo.findAllByUserId.mockResolvedValue([makeMemory()]);
      await new DeleteAssistantMemoryUseCase(repo).execute("mem-1", "user-1");
      expect(repo.delete).toHaveBeenCalledWith("mem-1", "user-1");
    });

    it("throws for a memory belonging to someone else", async () => {
      repo.findAllByUserId.mockResolvedValue([]);
      await expect(
        new DeleteAssistantMemoryUseCase(repo).execute("mem-1", "user-1"),
      ).rejects.toThrow(NotFoundException);
      expect(repo.delete).not.toHaveBeenCalled();
    });
  });
});
