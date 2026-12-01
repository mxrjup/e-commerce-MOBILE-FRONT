import { StyleSheet, View } from 'react-native';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getOrderStatusLabel, type OrderStatusKey } from '@/services/order-status';

/** The status of an order: blue while it moves, green once delivered, red if cancelled, grey before payment. */
export function StatusPill({ status }: { status: OrderStatusKey }) {
  const theme = useTheme();
  const tone = status === 'DELIVERED' ? [theme.okSoft, theme.ok] : status === 'CANCELLED' ? [theme.dangerSoft, theme.danger]
    : status === 'NEW' ? [theme.backgroundElement, theme.textSecondary] : [theme.backgroundSelected, theme.accent];
  return <View style={[styles.pill, { backgroundColor: tone[0] }]}>
    <ThemedText style={[Type.caption, styles.text, { color: tone[1] }]}>{getOrderStatusLabel(status)}</ThemedText>
  </View>;
}

const styles = StyleSheet.create({
  pill: { alignSelf: 'flex-start', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 3 },
  text: { fontWeight: '600' },
});
