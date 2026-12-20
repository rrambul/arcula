import { Text, View } from "react-native";

import { Segmented } from "@/components/ui";
import { useThemedStyles } from "@/lib/theme-context";
import { makeFieldStyles } from "@/components/field-styles";

/** A label above a `Segmented` control. */
export function SegmentedField<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
}) {
  const { styles } = useThemedStyles(makeFieldStyles);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Segmented value={value} onChange={onChange} options={options} />
    </View>
  );
}
