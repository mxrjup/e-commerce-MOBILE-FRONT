import { StyleSheet, View } from 'react-native';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** The ink stamp pressed on a paid receipt. */
export function Stamp({ label, date }: { label: string; date?: string }) {
  const theme = useTheme();
  return <View accessible accessibilityLabel={date ? `${label} le ${date}` : label}
    style={[styles.stamp, { borderColor: theme.accent }]}>
    <ThemedText style={[styles.label, { color: theme.accent }]}>{label}</ThemedText>
    {!!date && <ThemedText style={[styles.date, { color: theme.accent }]}>{date}</ThemedText>}
  </View>;
}

const styles = StyleSheet.create({
  stamp: { borderWidth: 3, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 3, transform: [{ rotate: '-9deg' }], opacity: 0.88, alignItems: 'center' },
  label: { fontFamily: Fonts.monoStrong, fontSize: 24, lineHeight: 30, letterSpacing: 3 },
  date: { fontFamily: Fonts.monoStrong, fontSize: 9, lineHeight: 11, letterSpacing: 1 },
});
