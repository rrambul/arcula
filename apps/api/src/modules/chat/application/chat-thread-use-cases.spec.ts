import { NotFoundException } from "@nestjs/common";
import { ListChatThreadsUseCase } from "./queries/list-chat-threads.use-case";
import { GetChatThreadUseCase } from "./queries/get-chat-thread.use-case";
import { RenameChatThreadUseCase } from "./commands/rename-chat-thread.use-case";
import { DeleteChatThreadUseCase } from "./commands/delete-chat-thread.use-case";
import { ChatMessageEntity, ChatThreadEntity } from "../domain/entities/chat-thread.entity";

const createdAt = new Date("2026-07-01T10:00:00.000Z");
const updatedAt = new Date("2026-07-02T10:00:00.000Z");

function makeMessage(role: "USER" | "ASSISTANT", content: string) {
  return new ChatMessageEntity({
    id: `msg-${content}`,
    userId: "user-1",
    threadId: "thread-1",
    role,
    content,
    createdAt,
  });
}

function makeThread(messages: ChatMessageEntity[] = []) {
  return new ChatThreadEntity(
    {
      id: "thread-1",
      userId: "user-1",
      title: "Trip planning",
      messageCount: messages.length,
      lastMessage: messages[messages.length - 1]?.content ?? null,
      createdAt,
      updatedAt,
    },
    messages,
  );
}

describe("chat thread use cases", () => {
  let repo: any;
  let proposals: any;

  beforeEach(() => {
    proposals = {
      rejectPendingForThread: jest.fn().mockResolvedValue(0),
      listPending: jest.fn().mockResolvedValue([]),
    };
    repo = {
      findAllByUserId: jest.fn(),
      findByIdWithMessages: jest.fn(),
      create: jest.fn(),
      rename: jest.fn(),
      delete: jest.fn().mockResolvedValue(true),
      appendMessages: jest.fn(),
      exists: jest.fn(),
    };
  });

  describe("ListChatThreadsUseCase", () => {
    it("returns threads with ISO dates and a preview of the last message", async () => {
      repo.findAllByUserId.mockResolvedValue([
        makeThread([makeMessage("ASSISTANT", "Sure thing")]),
      ]);
      const result = await new ListChatThreadsUseCase(repo).execute("user-1");

      expect(repo.findAllByUserId).toHaveBeenCalledWith("user-1");
      expect(result).toEqual([
        {
          id: "thread-1",
          title: "Trip planning",
          messageCount: 1,
          lastMessage: "Sure thing",
          createdAt: createdAt.toISOString(),
          updatedAt: updatedAt.toISOString(),
        },
      ]);
    });
  });

  describe("GetChatThreadUseCase", () => {
    it("returns the thread with its messages in chat form", async () => {
      repo.findByIdWithMessages.mockResolvedValue(
        makeThread([makeMessage("USER", "hi"), makeMessage("ASSISTANT", "hello")]),
      );
      const result = await new GetChatThreadUseCase(repo, proposals).execute("thread-1", "user-1");

      expect(result.messages).toEqual([
        { role: "user", content: "hi" },
        { role: "assistant", content: "hello" },
      ]);
    });

    it("throws when the thread is not the user own", async () => {
      repo.findByIdWithMessages.mockResolvedValue(null);
      await expect(
        new GetChatThreadUseCase(repo, proposals).execute("thread-1", "user-1"),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe("RenameChatThreadUseCase", () => {
    it("renames an existing thread", async () => {
      repo.exists.mockResolvedValue(true);
      repo.rename.mockResolvedValue(makeThread());
      const result = await new RenameChatThreadUseCase(repo).execute("thread-1", "user-1", "Japan");

      expect(repo.rename).toHaveBeenCalledWith("thread-1", "user-1", "Japan");
      expect(result.title).toBe("Trip planning");
    });

    it("throws instead of renaming a thread the user does not own", async () => {
      repo.exists.mockResolvedValue(false);
      await expect(
        new RenameChatThreadUseCase(repo).execute("thread-1", "user-1", "Japan"),
      ).rejects.toThrow(NotFoundException);
      expect(repo.rename).not.toHaveBeenCalled();
    });
  });

  describe("DeleteChatThreadUseCase", () => {
    it("deletes an existing thread", async () => {
      repo.exists.mockResolvedValue(true);
      await new DeleteChatThreadUseCase(repo, proposals).execute("thread-1", "user-1");
      expect(repo.delete).toHaveBeenCalledWith("thread-1", "user-1");
    });

    it("declines the writes the thread had queued before deleting it", async () => {
      // The thread link is SetNull, so a PENDING action would otherwise outlive
      // its conversation while staying confirmable with no card to show it.
      repo.exists.mockResolvedValue(true);
      await new DeleteChatThreadUseCase(repo, proposals).execute("thread-1", "user-1");
      expect(proposals.rejectPendingForThread).toHaveBeenCalledWith("user-1", "thread-1");
    });

    it("throws instead of deleting a thread the user does not own", async () => {
      repo.exists.mockResolvedValue(false);
      await expect(
        new DeleteChatThreadUseCase(repo, proposals).execute("thread-1", "user-1"),
      ).rejects.toThrow(NotFoundException);
      expect(repo.delete).not.toHaveBeenCalled();
      expect(proposals.rejectPendingForThread).not.toHaveBeenCalled();
    });
  });
});
