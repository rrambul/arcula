import { describe, it, expect } from "vitest";
import type { ChatMessage, ProposedAction } from "@arcula/shared-types";
import { NEW_CONVERSATION, chatConversationReducer } from "./chat-conversation";

const action = { id: "a1" } as ProposedAction;
const user: ChatMessage = { role: "user", content: "hi" };

describe("chatConversationReducer", () => {
  it("records the user's turn, then the answer with its thread and proposals", () => {
    let state = chatConversationReducer(NEW_CONVERSATION, { type: "userSent", messages: [user] });
    state = chatConversationReducer(state, {
      type: "answered",
      threadId: "t1",
      answer: "hello",
      pendingActions: [action],
    });
    expect(state).toEqual({
      threadId: "t1",
      messages: [user, { role: "assistant", content: "hello" }],
      pendingActions: [action],
      failedTurn: null,
    });
  });

  it("clears proposals the next answer doesn't carry", () => {
    const state = chatConversationReducer(
      { threadId: "t1", messages: [user], pendingActions: [action], failedTurn: null },
      { type: "answered", threadId: "t1", answer: "ok" },
    );
    expect(state.pendingActions).toEqual([]);
  });

  it("keeps a failed turn out of the messages, with the question to send again", () => {
    const earlier: ChatMessage[] = [user, { role: "assistant", content: "hello" }];
    const question: ChatMessage = { role: "user", content: "and now?" };
    const state = chatConversationReducer(
      {
        threadId: "t1",
        messages: [...earlier, question],
        pendingActions: [action],
        failedTurn: null,
      },
      { type: "failed", message: "Something went wrong" },
    );
    expect(state).toEqual({
      threadId: "t1",
      messages: earlier,
      pendingActions: [action],
      failedTurn: { message: "Something went wrong", question: "and now?" },
    });
  });

  it("clears the failed turn on the next send and on an answer", () => {
    const failed = { ...NEW_CONVERSATION, failedTurn: { message: "x", question: "hi" } };
    expect(
      chatConversationReducer(failed, { type: "userSent", messages: [user] }).failedTurn,
    ).toBeNull();
    expect(
      chatConversationReducer(failed, { type: "answered", threadId: "t1", answer: "ok" })
        .failedTurn,
    ).toBeNull();
  });

  it("replaces a decided proposal in place and leaves the others", () => {
    const other = { id: "a2", status: "PENDING" } as ProposedAction;
    const pending = { id: "a1", status: "PENDING" } as ProposedAction;
    const confirmed = { id: "a1", status: "CONFIRMED" } as ProposedAction;
    const state = chatConversationReducer(
      { ...NEW_CONVERSATION, threadId: "t1", pendingActions: [pending, other] },
      { type: "actionDecided", action: confirmed },
    );
    expect(state.pendingActions).toEqual([confirmed, other]);
  });

  it("opens a thread by id, then replaces the conversation when it loads", () => {
    let state = chatConversationReducer(
      { ...NEW_CONVERSATION, messages: [user] },
      { type: "threadOpened", threadId: "t2" },
    );
    expect(state).toMatchObject({ threadId: "t2", messages: [user] });

    state = chatConversationReducer(state, {
      type: "threadLoaded",
      messages: [],
      pendingActions: [action],
    });
    expect(state).toEqual({
      threadId: "t2",
      messages: [],
      pendingActions: [action],
      failedTurn: null,
    });

    state = chatConversationReducer(state, { type: "threadLoaded", messages: [user] });
    expect(state.pendingActions).toEqual([]);
  });

  it("starts a new chat from nothing", () => {
    const state = chatConversationReducer(
      { threadId: "t1", messages: [user], pendingActions: [action], failedTurn: null },
      { type: "newChat" },
    );
    expect(state).toEqual(NEW_CONVERSATION);
  });
});
