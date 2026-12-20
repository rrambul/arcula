import { useState } from "react";
import { Redirect } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import {
  useAssistantMemories,
  useCreateAssistantMemory,
  useDeleteAssistantMemory,
  type AssistantMemoryKind,
} from "@/api/use-finances";
import { ScreenHeader } from "@/components/screen-header";
import { Badge, Button, Card, Muted, Screen, Segmented, Spinner, TextField } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { radius, spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useMutationErrorAlert } from "@/lib/mutation-error";

const KIND_OPTIONS: { value: AssistantMemoryKind; label: string }[] = [
  { value: "GOAL", label: "Goal" },
  { value: "PREFERENCE", label: "Preference" },
  { value: "FACT", label: "Fact" },
  { value: "CONSTRAINT", label: "Limit" },
];

const KIND_LABELS: Record<AssistantMemoryKind, string> = {
  GOAL: "Goal",
  PREFERENCE: "Preference",
  FACT: "Fact",
  CONSTRAINT: "Limit",
};

/**
 * What Arcula remembers about the user between conversations, and the control
 * to add or forget any of it.
 */
export default function AssistantMemoryScreen() {
  const alertError = useMutationErrorAlert();
  const { session } = useAuth();
  const { styles } = useThemedStyles(makeStyles);
  const { data: memories, isLoading } = useAssistantMemories();
  const createMemory = useCreateAssistantMemory();
  const deleteMemory = useDeleteAssistantMemory();
  const [kind, setKind] = useState<AssistantMemoryKind>("GOAL");
  const [content, setContent] = useState("");

  if (!session) return <Redirect href="/sign-in" />;

  const trimmed = content.trim();

  function add() {
    if (trimmed.length < 3 || createMemory.isPending) return;
    createMemory.mutate(
      { kind, content: trimmed },
      { onError: alertError, onSuccess: () => setContent("") },
    );
  }

  return (
    <Screen>
      <ScreenHeader title="Memory" />
      <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
        <Muted>
          What Arcula remembers about you between conversations. Delete anything you&apos;d rather
          it forgot.
        </Muted>

        {isLoading ? <Spinner /> : null}

        {!isLoading && memories?.length === 0 ? (
          <Muted>
            Nothing remembered yet. Tell Arcula about your goals and it will keep track.
          </Muted>
        ) : null}

        {memories?.map((memory) => (
          <Card key={memory.id}>
            <View style={styles.row}>
              <View style={styles.rowMain}>
                <Badge label={KIND_LABELS[memory.kind]} />
                <Text style={styles.content}>{memory.content}</Text>
              </View>
              <Pressable
                onPress={() => deleteMemory.mutate(memory.id, { onError: alertError })}
                disabled={deleteMemory.isPending}
                hitSlop={8}
                style={({ pressed }) => [styles.forget, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`Forget ${memory.content}`}
              >
                <Text style={styles.forgetText}>Forget</Text>
              </Pressable>
            </View>
          </Card>
        ))}

        <Card>
          <Text style={styles.addTitle}>Add something to remember</Text>
          <Segmented options={KIND_OPTIONS} value={kind} onChange={setKind} />
          <TextField
            label="Memory"
            value={content}
            onChangeText={setContent}
            placeholder="e.g. Saving for a trip to Japan in December"
            maxLength={300}
            multiline
          />
          <Button
            label="Remember this"
            onPress={add}
            loading={createMemory.isPending}
            disabled={trimmed.length < 3}
          />
        </Card>
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    list: { padding: spacing.lg, gap: spacing.md },
    row: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
    rowMain: { flex: 1, gap: spacing.xs, alignItems: "flex-start" },
    content: { fontSize: 15, color: colors.foreground, lineHeight: 21 },
    addTitle: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.foreground,
      marginBottom: spacing.sm,
    },
    forget: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
    },
    forgetText: { fontSize: 13, color: colors.destructive, fontWeight: "600" },
    pressed: { opacity: 0.7 },
  });
