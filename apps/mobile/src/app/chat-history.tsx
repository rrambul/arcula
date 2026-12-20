import { Redirect, router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { useChatThreads, useDeleteChatThread } from "@/api/use-finances";
import { ScreenHeader } from "@/components/screen-header";
import { Card, Center, Muted, Screen, Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { radius, spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useMutationErrorAlert } from "@/lib/mutation-error";

/** Saved assistant conversations. Tapping one reopens it in the chat screen. */
export default function ChatHistoryScreen() {
  const alertError = useMutationErrorAlert();
  const { session } = useAuth();
  const { styles } = useThemedStyles(makeStyles);
  const { data: threads, isLoading } = useChatThreads();
  const deleteThread = useDeleteChatThread();

  if (!session) return <Redirect href="/sign-in" />;

  function open(threadId: string) {
    router.replace({ pathname: "/chat", params: { threadId } });
  }

  return (
    <Screen>
      <ScreenHeader title="History" />
      {isLoading ? (
        <Center>
          <Spinner />
        </Center>
      ) : !threads || threads.length === 0 ? (
        <Center>
          <Muted>Your conversations will show up here.</Muted>
        </Center>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {threads.map((thread) => (
            <Card key={thread.id}>
              <View style={styles.row}>
                <Pressable
                  onPress={() => open(thread.id)}
                  style={styles.rowMain}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${thread.title}`}
                >
                  <Text style={styles.title} numberOfLines={1}>
                    {thread.title}
                  </Text>
                  {thread.lastMessage ? (
                    <Text style={styles.preview} numberOfLines={1}>
                      {thread.lastMessage}
                    </Text>
                  ) : null}
                </Pressable>
                <Pressable
                  onPress={() => deleteThread.mutate(thread.id, { onError: alertError })}
                  disabled={deleteThread.isPending}
                  hitSlop={8}
                  style={({ pressed }) => [styles.delete, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${thread.title}`}
                >
                  <Text style={styles.deleteText}>Delete</Text>
                </Pressable>
              </View>
            </Card>
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    list: { padding: spacing.lg, gap: spacing.md },
    row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
    rowMain: { flex: 1, gap: 2 },
    title: { fontSize: 15, fontWeight: "600", color: colors.foreground },
    preview: { fontSize: 13, color: colors.mutedForeground },
    delete: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
    },
    deleteText: { fontSize: 13, color: colors.destructive, fontWeight: "600" },
    pressed: { opacity: 0.7 },
  });
