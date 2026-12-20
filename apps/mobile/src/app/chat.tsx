import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { ChatMessage } from "@arcula/shared-types";
import { chatConversationReducer, NEW_CONVERSATION } from "@arcula/shared-utils";

import { useChatThread, useSendChat } from "@/api/use-finances";
import { ActionConfirmCard } from "@/components/action-confirm-card";
import { Arcula, type ArculaState } from "@/components/arcula";
import { Markdown } from "@/components/markdown";
import { ScreenHeader } from "@/components/screen-header";
import { Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { radius, spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

const GREETING: ChatMessage = {
  role: "assistant",
  content: "Hi! Ask me anything about your finances this month.",
};

const SUGGESTIONS = [
  "What can you help me with?",
  "What are my biggest expenses this month?",
  "How am I doing against my budgets?",
];

export default function ChatScreen() {
  const { session } = useAuth();
  const sendChat = useSendChat();
  const { colors, styles } = useThemedStyles(makeStyles);
  const { ask, threadId: threadParam } = useLocalSearchParams<{
    ask?: string;
    threadId?: string;
  }>();

  // The thread, its stored messages and the writes awaiting approval, in one
  // reducer shared with the web app. A thread id in the route opens that thread.
  const [conversation, dispatch] = useReducer(
    chatConversationReducer,
    typeof threadParam === "string" && threadParam ? threadParam : null,
    (threadId) => ({ ...NEW_CONVERSATION, threadId }),
  );
  const { threadId, pendingActions } = conversation;
  const [input, setInput] = useState("");
  const [justReplied, setJustReplied] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const askedRef = useRef(false);
  const { isPending: sending, mutateAsync: sendMessages } = sendChat;

  // Opening a conversation from the history replaces what is on screen.
  const { data: loadedThread } = useChatThread(threadId);
  useEffect(() => {
    if (!loadedThread) return;
    // Reopening a conversation must resurface anything still awaiting approval.
    dispatch({
      type: "threadLoaded",
      messages: loadedThread.messages,
      pendingActions: loadedThread.pendingActions,
    });
  }, [loadedThread]);

  // The canned greeting is local decoration — it opens a conversation that was
  // not loaded from the history and never goes into the stored thread.
  const messages: ChatMessage[] = loadedThread
    ? conversation.messages
    : [GREETING, ...conversation.messages];

  const send = useCallback(
    async (text: string) => {
      const value = text.trim();
      if (!value || sending) return;
      setJustReplied(false);
      const next: ChatMessage[] = [...conversation.messages, { role: "user", content: value }];
      dispatch({ type: "userSent", messages: next });
      try {
        const res = await sendMessages({ messages: next, threadId: threadId ?? undefined });
        dispatch({
          type: "answered",
          threadId: res.threadId,
          answer: res.answer,
          pendingActions: res.pendingActions,
        });
        setJustReplied(true);
      } catch (e) {
        dispatch({
          type: "failed",
          message: e instanceof Error ? e.message : "Sorry, something went wrong. Try again.",
        });
      }
    },
    [conversation.messages, sending, sendMessages, threadId],
  );

  // Deep-link: auto-send an incoming `?ask=` question exactly once on mount.
  useEffect(() => {
    if (askedRef.current) return;
    const question = typeof ask === "string" ? ask.trim() : "";
    if (!question) return;
    askedRef.current = true;
    void send(question);
  }, [ask, send]);

  if (!session) return <Redirect href="/sign-in" />;

  const trimmed = input.trim();
  const canSend = trimmed.length > 0 && !sendChat.isPending;
  const arculaState: ArculaState = sendChat.isPending ? "thinking" : justReplied ? "happy" : "idle";

  async function onSend() {
    const text = input.trim();
    if (!text || sendChat.isPending) return;
    setInput("");
    await send(text);
  }

  function onSuggestion(text: string) {
    if (sendChat.isPending) return;
    void send(text);
  }

  function startNewChat() {
    dispatch({ type: "newChat" });
    setInput("");
  }

  return (
    <Screen>
      <ScreenHeader title="Assistant" />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
        keyboardVerticalOffset={8}
      >
        <View style={styles.avatarRow}>
          <Arcula state={arculaState} size={48} />
          <View style={styles.avatarTextWrap}>
            <Text style={styles.avatarName}>Arcula</Text>
            <Text style={styles.avatarStatus}>
              {sendChat.isPending ? "Thinking…" : "Your finance assistant"}
            </Text>
          </View>
        </View>
        <View style={styles.toolbar}>
          <Pressable
            onPress={() => router.push("/chat-history")}
            style={({ pressed }) => [styles.toolbarButton, pressed && styles.chipPressed]}
            accessibilityRole="button"
          >
            <Text style={styles.toolbarText}>History</Text>
          </Pressable>
          <Pressable
            onPress={startNewChat}
            style={({ pressed }) => [styles.toolbarButton, pressed && styles.chipPressed]}
            accessibilityRole="button"
          >
            <Text style={styles.toolbarText}>New</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/assistant-memory")}
            style={({ pressed }) => [styles.toolbarButton, pressed && styles.chipPressed]}
            accessibilityRole="button"
          >
            <Text style={styles.toolbarText}>Memory</Text>
          </Pressable>
        </View>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.thread}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.map((m, i) => {
            const isUser = m.role === "user";
            return (
              <View
                key={i}
                style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAssistant]}
              >
                {isUser ? (
                  <Text style={[styles.bubbleText, styles.bubbleTextUser]}>{m.content}</Text>
                ) : (
                  <Markdown text={m.content} />
                )}
              </View>
            );
          })}
          {conversation.failedTurn ? (
            <>
              {conversation.failedTurn.question ? (
                <View style={[styles.bubble, styles.bubbleUser, styles.bubbleFailed]}>
                  <Text style={[styles.bubbleText, styles.bubbleTextUser]}>
                    {conversation.failedTurn.question}
                  </Text>
                </View>
              ) : null}
              <View style={[styles.bubble, styles.bubbleAssistant]}>
                <Text style={styles.bubbleText}>{conversation.failedTurn.message}</Text>
                {conversation.failedTurn.question ? (
                  <Pressable
                    onPress={() => onSuggestion(conversation.failedTurn?.question ?? "")}
                    style={({ pressed }) => [styles.retry, pressed && styles.chipPressed]}
                    accessibilityRole="button"
                  >
                    <Text style={styles.toolbarText}>Try again</Text>
                  </Pressable>
                ) : null}
              </View>
            </>
          ) : null}
          {pendingActions.map((action) => (
            <ActionConfirmCard key={action.id} action={action} />
          ))}
          {sendChat.isPending ? (
            <View style={[styles.bubble, styles.bubbleAssistant]}>
              <Text style={styles.bubbleText}>Thinking…</Text>
            </View>
          ) : null}
          {!loadedThread && conversation.messages.length === 0 ? (
            <View style={styles.suggestions}>
              {SUGGESTIONS.map((s) => (
                <Pressable
                  key={s}
                  onPress={() => onSuggestion(s)}
                  style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
                  accessibilityRole="button"
                >
                  <Text style={styles.chipText}>{s}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.inputRow}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask a question…"
            placeholderTextColor={colors.mutedForeground}
            style={styles.input}
            multiline
          />
          <Pressable
            onPress={onSend}
            disabled={!canSend}
            style={({ pressed }) => [
              styles.send,
              !canSend && styles.sendDisabled,
              pressed && styles.sendPressed,
            ]}
            accessibilityRole="button"
          >
            <Text style={styles.sendText}>Send</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    flex: { flex: 1 },
    avatarRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.sm,
    },
    avatarTextWrap: { flex: 1 },
    avatarName: { fontSize: 16, fontWeight: "700", color: colors.foreground },
    avatarStatus: { fontSize: 13, color: colors.mutedForeground },
    toolbar: {
      flexDirection: "row",
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.sm,
    },
    toolbarButton: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      backgroundColor: colors.card,
    },
    toolbarText: { fontSize: 13, color: colors.foreground, fontWeight: "600" },
    thread: { padding: spacing.lg, gap: spacing.md },
    bubble: {
      maxWidth: "85%",
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    bubbleUser: { alignSelf: "flex-end", backgroundColor: colors.primary },
    bubbleAssistant: { alignSelf: "flex-start", backgroundColor: colors.muted },
    bubbleText: { fontSize: 15, color: colors.foreground, lineHeight: 21 },
    bubbleTextUser: { color: colors.primaryForeground },
    // The question that got no answer: still shown, dimmed, until it is sent again.
    bubbleFailed: { opacity: 0.6 },
    retry: {
      marginTop: spacing.sm,
      alignSelf: "flex-start",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      backgroundColor: colors.card,
    },
    suggestions: { gap: spacing.sm, alignSelf: "stretch" },
    chip: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      backgroundColor: colors.card,
    },
    chipPressed: { opacity: 0.7 },
    chipText: { fontSize: 14, color: colors.foreground },
    inputRow: {
      flexDirection: "row",
      alignItems: "flex-end",
      gap: spacing.sm,
      padding: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    input: {
      flex: 1,
      maxHeight: 120,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      fontSize: 15,
      color: colors.foreground,
      backgroundColor: colors.card,
    },
    send: {
      backgroundColor: colors.primary,
      borderRadius: radius.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    sendDisabled: { opacity: 0.5 },
    sendPressed: { opacity: 0.85 },
    sendText: { color: colors.primaryForeground, fontWeight: "700", fontSize: 15 },
  });
