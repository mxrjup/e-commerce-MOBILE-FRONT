import { Pressable, StyleSheet, View } from 'react-native';

import { TicketStatusBadge } from '@/components/pages/support/ticket-status-badge';
import { Icon } from '@/components/shared/ui/icon';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { Gutter, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getTicketCategoryLabel, type SupportTicketSummary } from '@/services/support-api';

type SupportTicketCardProps = {
  ticket: SupportTicketSummary;
  onPress: (ticketId: number) => void;
};

/** A ticket in the list: a hairline row with its number, subject, order and state. */
export function SupportTicketCard({ ticket, onPress }: SupportTicketCardProps) {
  const theme = useTheme();
  const updatedLabel = ticket.updatedAt
    ? new Date(ticket.updatedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';

  return <Pressable accessibilityRole="button" accessibilityLabel={`Ouvrir le ticket ${ticket.subject}`} onPress={() => onPress(ticket.id)}
    style={({ pressed }) => [styles.row, { borderBottomColor: theme.border, opacity: pressed ? 0.6 : 1 }]}>
    <View style={styles.main}>
      <ThemedText style={Type.label} themeColor="textMuted">{`N° ${ticket.id} · ${getTicketCategoryLabel(ticket.category)}`}</ThemedText>
      <ThemedText style={styles.subject} numberOfLines={2}>{ticket.subject}</ThemedText>
      {!!ticket.orderNumber && <ThemedText style={Type.mono} themeColor="textSecondary">{`Commande ${ticket.orderNumber}`}</ThemedText>}
      <View style={styles.meta}>
        <TicketStatusBadge status={ticket.status} />
        <ThemedText style={Type.caption} themeColor="textMuted">
          {`${ticket.messageCount} message${ticket.messageCount > 1 ? 's' : ''}${updatedLabel ? ` · mis à jour le ${updatedLabel}` : ''}`}
        </ThemedText>
      </View>
    </View>
    <Icon name="chevron" size={18} color={theme.textMuted} />
  </Pressable>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: Gutter, paddingVertical: 14, borderBottomWidth: 1 },
  main: { flex: 1, gap: 4 },
  subject: { fontSize: 16, lineHeight: 21, fontWeight: '600' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 },
});
