import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/shared/navigation/app-header';
import { formatPrice } from '@/components/shared/catalog/catalog-products';
import { Icon } from '@/components/shared/ui/icon';
import { StatusPill } from '@/components/shared/ui/status-pill';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ThemedView } from '@/components/shared/ui/themed-view';
import { ControlSize, LoginTypography, Radius, Spacing, Type } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { getOrderStatusLabel, loadOrderHistory, type OrderHistoryEntry } from '@/services/order-status';

export function OrderHistoryPage() {
  const theme = useTheme();
  const { user } = useAuth();
  const api = useApi();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ user: typeof user; api: typeof api; attempt: number; orders: OrderHistoryEntry[]; error: string }>();
  const current = user && result?.user?.sub === user.sub && result.attempt === attempt ? result : undefined;
  const orders = current?.orders ?? [];
  const loading = !!user && !current;
  const error = current?.error ?? '';

  useEffect(() => {
    if (!user) return;
    let active = true;
    void loadOrderHistory(api).then((loaded) => {
      if (active) setResult({ user, api, attempt, ...loaded });
    });
    return () => { active = false; };
  }, [api, user, attempt]);

  return <ThemedView style={styles.root}><SafeAreaView style={styles.root}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <AppHeader back padded={false} />
      <View style={styles.header}>
        <ThemedText accessibilityRole="header" style={LoginTypography.title}>Mes commandes</ThemedText>
        <ThemedText themeColor="textSecondary" style={LoginTypography.body}>Touchez une commande pour la suivre et ouvrir sa facture.</ThemedText>
      </View>

      {!user ? (
        <View style={[styles.card, { backgroundColor: theme.background, borderColor: theme.border }]}> 
          <ThemedText style={LoginTypography.body}>Connectez-vous pour consulter vos commandes.</ThemedText>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate('/login')}
            style={({ pressed }) => [styles.primaryButton, { backgroundColor: theme.accent, opacity: pressed ? 0.8 : 1 }]}
          >
            <ThemedText style={[LoginTypography.button, { color: theme.onAccent }]}>Se connecter</ThemedText>
          </Pressable>
        </View>
      ) : loading ? (
        <View style={[styles.card, { backgroundColor: theme.background, borderColor: theme.border }]}> 
          <ThemedText style={LoginTypography.body}>Chargement de l’historique…</ThemedText>
        </View>
      ) : error ? (
        <View style={[styles.card, { backgroundColor: theme.background, borderColor: theme.border }]}> 
          <ThemedText style={LoginTypography.body}>{error}</ThemedText>
          <Pressable
            accessibilityRole="button"
            onPress={() => setAttempt(value => value + 1)}
            style={({ pressed }) => [styles.primaryButton, { backgroundColor: theme.accent, opacity: pressed ? 0.8 : 1 }]}
          >
            <ThemedText style={[LoginTypography.button, { color: theme.onAccent }]}>Réessayer</ThemedText>
          </Pressable>
        </View>
      ) : orders.length === 0 ? (
        <View style={[styles.card, { backgroundColor: theme.background, borderColor: theme.border }]}> 
          <ThemedText style={LoginTypography.body}>Aucune commande dans votre historique.</ThemedText>
        </View>
      ) : <View style={[styles.list, { borderTopColor: theme.border }]}>{orders.map(order => (
        <Pressable key={order.id} accessibilityRole="button"
          accessibilityLabel={`Commande ${order.orderNumber}, ${getOrderStatusLabel(order.status)}, ${formatPrice(order.totalInclTax)}`}
          onPress={() => router.navigate({ pathname: '/orders/[id]', params: { id: String(order.id) } })}
          style={({ pressed }) => [styles.row, { borderBottomColor: theme.border, opacity: pressed ? 0.6 : 1 }]}>
          <View style={styles.rowMain}>
            <ThemedText style={[Type.money, styles.number]}>{order.orderNumber}</ThemedText>
            <ThemedText style={Type.small} themeColor="textMuted">{new Date(order.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })} · {order.itemCount} article{order.itemCount > 1 ? 's' : ''}</ThemedText>
            <StatusPill status={order.status} />
          </View>
          <ThemedText style={Type.money}>{formatPrice(order.totalInclTax)}</ThemedText>
          <Icon name="chevron" size={18} color={theme.textMuted} />
        </Pressable>
      ))}</View>}
    </ScrollView>
  </SafeAreaView></ThemedView>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 20, maxWidth: 1200, width: '100%', alignSelf: 'center', paddingBottom: 32 },
  header: { gap: 8 },
  card: { borderWidth: 1, borderRadius: Radius.card, padding: 16, gap: 12 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, borderTopWidth: 1 },
  totalLabel: { marginRight: 8 },
  list: { borderTopWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1 },
  rowMain: { flex: 1, gap: 4 },
  number: { fontSize: 14 },
  primaryButton: { minHeight: ControlSize.primary, borderRadius: Radius.control, paddingHorizontal: Spacing.four, alignItems: 'center', justifyContent: 'center' },
  secondaryAction: { minHeight: 44, borderWidth: 1, borderRadius: Radius.control, justifyContent: 'center', alignItems: 'center', paddingVertical: Spacing.small },
});
