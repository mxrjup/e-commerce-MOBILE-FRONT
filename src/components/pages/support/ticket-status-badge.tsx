import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/shared/ui/themed-text';
import { Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getTicketStatusLabel, type TicketStatus } from '@/services/support-api';

/** A ticket's state: blue while it is open, solid blue when the customer is expected to answer, green once resolved. */
export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const theme = useTheme();
  const palette: Record<TicketStatus, [string, string]> = {
    OPEN: [theme.backgroundSelected, theme.accent],
    IN_PROGRESS: [theme.backgroundSelected, theme.accent],
    WAITING_CUSTOMER: [theme.accent, theme.onAccent],
    RESOLVED: [theme.okSoft, theme.ok],
    CLOSED: [theme.backgroundElement, theme.textMuted],
  };
  const [background, color] = palette[status];
  return <View style={[styles.badge, { backgroundColor: background }]}>
    <ThemedText style={[Type.caption, styles.text, { color }]}>{getTicketStatusLabel(status)}</ThemedText>
  </View>;
}

const styles = StyleSheet.create({
  badge: { borderRadius: 10, paddingHorizontal: 9, paddingVertical: 3, alignSelf: 'flex-start' },
  text: { fontWeight: '600' },
});
