import { Redirect, useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { useBatchUpdateFundContributions, useFunds } from "@/api/use-finances";
import { ContributionRow } from "@/components/fund-contributions/contribution-row";
import { ScreenHeader } from "@/components/screen-header";
import { Button, Card, Screen, SectionLabel, Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useAmountEdits } from "@/lib/use-amount-edits";
import { useMutationErrorAlert } from "@/lib/mutation-error";

export default function FundContributionsScreen() {
  const alertError = useMutationErrorAlert();
  const { session } = useAuth();
  const { fundId, fundName } = useLocalSearchParams<{ fundId?: string; fundName?: string }>();
  const { data, isLoading } = useFunds();
  const { styles } = useThemedStyles(makeStyles);
  const batchUpdate = useBatchUpdateFundContributions();

  const fund = data?.find((f) => f.id === fundId);
  const contributions = fund?.contributions ?? [];
  const amounts = useAmountEdits(contributions);

  if (!session) return <Redirect href="/sign-in" />;
  if (!fundId) return <Redirect href="/funds" />;

  if (isLoading) {
    return (
      <Screen>
        <ScreenHeader title="Contributions" />
        <Spinner />
      </Screen>
    );
  }

  if (!fund) {
    return (
      <Screen>
        <ScreenHeader title="Contributions" />
        <View style={styles.content}>
          <Card>
            <Text style={styles.muted}>Not found</Text>
          </Card>
        </View>
      </Screen>
    );
  }

  function onSave() {
    if (amounts.changed.length === 0) return;
    // A failed save keeps the edits open and says why, instead of rejecting unhandled.
    batchUpdate.mutate(amounts.changed, { onSuccess: amounts.stop, onError: alertError });
  }

  return (
    <Screen>
      <ScreenHeader title="Contributions" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <SectionLabel>{fundName ?? fund.name}</SectionLabel>
          {contributions.length > 0 ? (
            <Pressable
              onPress={amounts.editing ? amounts.stop : amounts.start}
              style={({ pressed }) => [styles.editToggle, pressed && styles.pressed]}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text style={styles.editToggleText}>{amounts.editing ? "Done" : "Edit amounts"}</Text>
            </Pressable>
          ) : null}
        </View>

        {contributions.length === 0 ? (
          <Card>
            <Text style={styles.muted}>No contributions yet.</Text>
          </Card>
        ) : (
          <>
            {contributions.map((contribution) => (
              <ContributionRow
                key={contribution.id}
                contribution={contribution}
                editing={amounts.editing}
                editValue={amounts.valueOf(contribution)}
                onChangeAmount={(value) => amounts.setEdit(contribution.id, value)}
              />
            ))}
            {amounts.editing ? (
              <>
                <Button
                  label={`Save changes (${amounts.changed.length})`}
                  onPress={() => onSave()}
                  disabled={amounts.changed.length === 0}
                  loading={batchUpdate.isPending}
                />
                <Button label="Cancel" variant="ghost" onPress={amounts.stop} />
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: { padding: spacing.lg, gap: spacing.md },
    muted: { fontSize: 13, color: colors.mutedForeground },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.md,
    },
    editToggle: { padding: 2 },
    editToggleText: { fontSize: 14, fontWeight: "600", color: colors.primary },
    pressed: { opacity: 0.6 },
  });
