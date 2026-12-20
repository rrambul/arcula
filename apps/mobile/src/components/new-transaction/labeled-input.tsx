import { Text, TextInput, View, type TextInputProps } from "react-native";

import { useThemedStyles } from "@/lib/theme-context";
import { makeFieldStyles } from "@/components/field-styles";

type LabeledInputProps = Omit<TextInputProps, "style" | "placeholderTextColor"> & {
  label: string;
  /** Small helper text under the input. */
  hint?: string;
  /** Large bold text, for the amount. */
  emphasized?: boolean;
};

/** A label above a themed text input, with an optional hint below. */
export function LabeledInput({ label, hint, emphasized, ...inputProps }: LabeledInputProps) {
  const { colors, styles } = useThemedStyles(makeFieldStyles);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...inputProps}
        placeholderTextColor={colors.mutedForeground}
        style={[
          styles.input,
          emphasized && styles.amountInput,
          inputProps.multiline && styles.multiline,
        ]}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}
