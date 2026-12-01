import { Pressable, StyleSheet } from 'react-native';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** A filter or a recent search: a pill, filled ink when selected. */
export function Chip({ label, selected = false, onPress, accessibilityLabel }: { label: string; selected?: boolean; onPress: () => void; accessibilityLabel?: string }) {
  const theme = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ selected }} onPress={onPress}
    hitSlop={{ top: 7, bottom: 7 }}
    style={({ pressed }) => [styles.chip, { borderColor: selected ? theme.text : theme.borderStrong, backgroundColor: selected ? theme.text : theme.background, opacity: pressed ? 0.75 : 1 }]}>
    <ThemedText style={[Type.small, styles.label, { color: selected ? theme.background : theme.textSecondary }]}>{label}</ThemedText>
  </Pressable>;
}

const styles = StyleSheet.create({
  chip: { height: 34, paddingHorizontal: 14, borderRadius: 17, borderWidth: 1, justifyContent: 'center' },
  label: { fontWeight: '500' },
});
