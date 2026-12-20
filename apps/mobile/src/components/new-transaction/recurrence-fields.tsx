import { RecurrenceFrequency } from "@arcula/shared-types";

import { DateField } from "@/components/forms";
import { useTranslations } from "@/lib/i18n";
import { SegmentedField } from "./segmented-field";

/** One-time/Recurring toggle; when recurring, the frequency and optional end date. */
export function RecurrenceFields({
  recurring,
  onRecurringChange,
  frequency,
  onFrequencyChange,
  recurrenceEnd,
  onRecurrenceEndChange,
}: {
  recurring: boolean;
  onRecurringChange: (recurring: boolean) => void;
  frequency: RecurrenceFrequency;
  onFrequencyChange: (frequency: RecurrenceFrequency) => void;
  recurrenceEnd: string;
  onRecurrenceEndChange: (value: string) => void;
}) {
  const t = useTranslations();
  const repeatOptions: { value: "one-time" | "recurring"; label: string }[] = [
    { value: "one-time", label: t("transactionForm.oneTime") },
    { value: "recurring", label: t("transactionForm.recurring") },
  ];
  const frequencyOptions = [
    { value: RecurrenceFrequency.MONTHLY, label: t("transactionForm.monthly") },
    { value: RecurrenceFrequency.YEARLY, label: t("transactionForm.yearly") },
  ];
  return (
    <>
      <SegmentedField
        label={t("transactionForm.repeat")}
        value={recurring ? "recurring" : "one-time"}
        onChange={(v) => onRecurringChange(v === "recurring")}
        options={repeatOptions}
      />

      {recurring ? (
        <>
          <SegmentedField
            label={t("transactionForm.frequency")}
            value={frequency}
            onChange={onFrequencyChange}
            options={frequencyOptions}
          />
          <DateField
            label={t("transactionForm.repeatUntil")}
            value={recurrenceEnd}
            onChange={onRecurrenceEndChange}
            optional
          />
        </>
      ) : null}
    </>
  );
}
