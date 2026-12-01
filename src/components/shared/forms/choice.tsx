import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '@/components/shared/ui/icon';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ControlSize, Radius, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** A selectable option or a secondary action: outlined, the stamp blue and a check when selected. */
export function Choice({ label, accessibilityLabel, selected = false, onPress, disabled = false }: { label: string; accessibilityLabel?: string; selected?: boolean; onPress: () => void; disabled?: boolean }) {
  const theme = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.choice, {
      borderColor: selected ? theme.accent : theme.borderStrong, borderWidth: selected ? 2 : 1,
      paddingHorizontal: selected ? 13 : 14, backgroundColor: selected ? theme.backgroundSelected : theme.background,
      opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
    }]}>
    <View style={styles.row}>
      {selected && <Icon name="check" size={18} color={theme.accent} strokeWidth={2.2} />}
      <ThemedText style={[Type.body, styles.label, { color: selected ? theme.accent : theme.text }]}>{label}</ThemedText>
    </View>
  </Pressable>;
}

const styles = StyleSheet.create({
  choice: { borderRadius: Radius.control, paddingVertical: 10, minHeight: ControlSize.touch, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontWeight: '500', flexShrink: 1 },
});
