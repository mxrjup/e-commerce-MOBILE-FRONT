import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { productHref } from '@/components/pages/product/product-logic';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { Gutter, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  getNotificationTypeLabel,
  type UserNotification,
} from '@/services/notifications-api';

type NotificationItemCardProps = {
  notification: UserNotification;
  busy: boolean;
  onMarkRead: (id: number) => Promise<void>;
};

export function NotificationItemCard({
  notification,
  busy,
  onMarkRead,
}: NotificationItemCardProps) {
  const theme = useTheme();
  const formattedDate = notification.createdAt
    ? new Date(notification.createdAt).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  return <View style={[styles.row, { borderBottomColor: theme.border }]}>
    <View style={[styles.dot, { backgroundColor: notification.read ? 'transparent' : theme.accent }]} accessible={!notification.read} accessibilityLabel={notification.read ? undefined : 'Non lue'} />
    <View style={styles.main}>
      <View style={styles.top}>
        <ThemedText style={Type.label} themeColor="textMuted">{getNotificationTypeLabel(notification.type)}</ThemedText>
        {!!formattedDate && <ThemedText style={[Type.mono, styles.date]} themeColor="textMuted">{formattedDate}</ThemedText>}
      </View>
      <ThemedText style={[styles.title, notification.read && styles.read]}>{notification.title}</ThemedText>
      <ThemedText style={Type.small} themeColor="textSecondary">{notification.message}</ThemedText>
      {notification.variantAlert && <ThemedText style={Type.mono} themeColor="textMuted">
        {[notification.variantAlert.productName,
          notification.variantAlert.sku ? `Réf. ${notification.variantAlert.sku}` : `Variante n° ${notification.variantAlert.variantId}`,
          notification.variantAlert.currentStock !== null ? `stock ${notification.variantAlert.currentStock}` : ''].filter(Boolean).join(' · ')}
      </ThemedText>}
      <View style={styles.actions}>
        {!!notification.productSlug && <Pressable accessibilityRole="link" accessibilityLabel={`Voir le produit : ${notification.title}`}
          onPress={() => router.push(productHref(notification.productSlug!, notification.variantId))} hitSlop={8}
          style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
          <ThemedText style={[Type.small, styles.actionText, { color: theme.accent }]}>Voir le produit</ThemedText>
        </Pressable>}
        {!notification.read && <Pressable accessibilityRole="button" accessibilityLabel={`Marquer comme lue : ${notification.title}`}
          accessibilityState={{ disabled: busy, busy }} disabled={busy} onPress={() => void onMarkRead(notification.id)} hitSlop={8}
          style={({ pressed }) => [styles.action, { opacity: pressed || busy ? 0.6 : 1 }]}>
          <ThemedText style={[Type.small, styles.actionText]} themeColor="textSecondary">Marquer comme lue</ThemedText>
        </Pressable>}
      </View>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, paddingHorizontal: Gutter, paddingVertical: 14, borderBottomWidth: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  main: { flex: 1, gap: 4 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  date: { fontSize: 11 },
  title: { fontSize: 16, lineHeight: 21, fontWeight: '600' },
  read: { fontWeight: '500' },
  actions: { flexDirection: 'row', gap: 18, marginTop: 6, flexWrap: 'wrap' },
  action: { minHeight: 28, justifyContent: 'center' },
  actionText: { fontWeight: '600' },
});
