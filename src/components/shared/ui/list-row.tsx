import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '@/components/shared/ui/icon';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ControlSize, Fonts, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** A row of a settings-shaped list: icon, label, an optional count or value, a chevron; hairline below. */
export function ListRow({ icon, label, detail, badge, onPress }: { icon: IconName; label: string; detail?: string; badge?: number; onPress: () => void }) {
  const theme = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={[label, detail, badge ? `${badge} non lue${badge > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ')}
    onPress={onPress} style={({ pressed }) => [styles.row, { borderBottomColor: theme.border, opacity: pressed ? 0.6 : 1 }]}>
    <Icon name={icon} size={22} color={theme.text} />
    <ThemedText style={[Type.body, styles.label]}>{label}</ThemedText>
    {!!detail && <ThemedText style={Type.mono} themeColor="textMuted">{detail}</ThemedText>}
    {!!badge && <View style={[styles.badge, { backgroundColor: theme.accent }]}><ThemedText style={[styles.badgeText, { color: theme.onAccent }]}>{badge}</ThemedText></View>}
    <Icon name="chevron" size={18} color={theme.textMuted} />
  </Pressable>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: ControlSize.touch + 6, borderBottomWidth: 1 },
  label: { flex: 1, fontWeight: '500' },
  badge: { minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  badgeText: { fontFamily: Fonts.monoStrong, fontSize: 11, lineHeight: 14 },
});
