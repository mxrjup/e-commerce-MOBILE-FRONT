import { StyleSheet, View } from 'react-native';
import { Leader } from '@/components/shared/ticket/leader';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * One line of a receipt: label, dotted leader, amount in till figures.
 * `total` closes the receipt with a dashed rule and a larger amount.
 */
export function ReceiptRow({ label, value, tone = 'default', struck = false, total = false, small = false, accessibilityLabel, valueTestID }: {
  label: string; value: string; tone?: 'default' | 'muted' | 'ok' | 'sale'; struck?: boolean; total?: boolean; small?: boolean; accessibilityLabel?: string; valueTestID?: string;
}) {
  const theme = useTheme();
  const color = tone === 'ok' ? theme.ok : tone === 'sale' ? theme.danger : tone === 'muted' || struck ? theme.textMuted : theme.text;
  return <View accessible accessibilityLabel={accessibilityLabel ?? `${label} : ${value}`}
    style={[styles.row, total && [styles.total, { borderTopColor: theme.borderStrong }]]}>
    <ThemedText style={[total ? styles.totalLabel : small ? Type.caption : Type.small, { color: total ? theme.text : theme.textSecondary }]}>{label}</ThemedText>
    <Leader />
    <ThemedText testID={valueTestID} style={[total ? Type.moneyLarge : small ? styles.smallMoney : Type.money, { color }, struck && styles.struck]}>{value}</ThemedText>
  </View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', paddingVertical: 3 },
  total: { borderTopWidth: 1.5, borderStyle: 'dashed', marginTop: 8, paddingTop: 10 },
  totalLabel: { fontSize: 15, lineHeight: 22, fontWeight: '600' },
  smallMoney: { ...Type.mono, fontSize: 12 },
  struck: { textDecorationLine: 'line-through', fontFamily: Type.mono.fontFamily },
});
