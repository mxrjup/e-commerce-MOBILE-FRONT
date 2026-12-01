import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatPrice } from '@/components/shared/catalog/catalog-products';
import { AppHeader } from '@/components/shared/navigation/app-header';
import { Receipt } from '@/components/shared/ticket/receipt';
import { ReceiptRow } from '@/components/shared/ticket/receipt-row';
import { Button } from '@/components/shared/ui/button';
import { Icon } from '@/components/shared/ui/icon';
import { ListRow } from '@/components/shared/ui/list-row';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ThemedView } from '@/components/shared/ui/themed-view';
import { Gutter, Spacing, Type } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';
import { useCartSummary } from '@/hooks/use-cart-summary';
import { useTheme } from '@/hooks/use-theme';
import { getOrderStatusLabel, loadOrderHistory, type OrderHistoryEntry } from '@/services/order-status';

/** The account tab: who is signed in, the last order as a receipt, and every personal page. */
export function AccountPage() {
  const theme = useTheme();
  const api = useApi();
  const { user, busy, signOut } = useAuth();
  const cart = useCartSummary();
  const [orders, setOrders] = useState<OrderHistoryEntry[] | null>(null);

  useFocusEffect(useCallback(() => {
    if (!user) return;
    let active = true;
    void loadOrderHistory(api).then(({ orders: loaded }) => { if (active) setOrders(loaded); });
    return () => { active = false; };
  }, [api, user]));

  const last = orders?.[0];
  const name = user ? user.name || user.preferred_username || 'Votre compte' : '';

  return <ThemedView style={styles.root}><SafeAreaView edges={['top']} style={styles.root}>
    <AppHeader cartCount={cart.count} />
    <ScrollView contentContainerStyle={styles.content}>
      {!user ? <View style={styles.guest}>
        <ThemedText accessibilityRole="header" style={Type.title}>Votre compte</ThemedText>
        <ThemedText style={Type.body} themeColor="textSecondary">Connectez-vous pour commander, suivre vos colis et contacter le service client.</ThemedText>
        <Button label="Se connecter" onPress={() => router.navigate('/login')} />
        <Button variant="secondary" label="Créer un compte" onPress={() => router.navigate('/register')} />
      </View> : <>
        <View style={styles.who}>
          <ThemedText accessibilityRole="header" style={Type.title}>{name}</ThemedText>
          {!!user.email && <ThemedText style={Type.body} themeColor="textMuted">{user.email}</ThemedText>}
        </View>
        {last && <Receipt torn="both" style={styles.receipt}>
          <ThemedText style={[Type.label, styles.receiptHead]} themeColor="textMuted">Dernière commande</ThemedText>
          <ReceiptRow label={last.orderNumber} value={formatPrice(last.totalInclTax)} />
          <View style={[styles.status, { backgroundColor: theme.backgroundSelected }]}>
            <Icon name="box" size={14} color={theme.accent} />
            <ThemedText style={[Type.caption, styles.statusText, { color: theme.accent }]}>{getOrderStatusLabel(last.status)}</ThemedText>
          </View>
        </Receipt>}
        <View style={[styles.menu, { borderTopColor: theme.border }]}>
          <ListRow icon="receipt" label="Mes commandes" detail={orders ? String(orders.length) : undefined} onPress={() => router.navigate('/orders')} />
          <ListRow icon="bell" label="Notifications" onPress={() => router.navigate('/notifications')} />
          <ListRow icon="clock" label="Produits suivis" onPress={() => router.navigate('/notifications/alerts')} />
          <ListRow icon="user" label="Profil et adresses" onPress={() => router.navigate('/profile')} />
          <ListRow icon="chat" label="SAV" onPress={() => router.navigate('/support')} />
        </View>
        <Button variant="danger" label="Se déconnecter" icon="logout" busy={busy} onPress={() => void signOut()} style={styles.signOut} />
      </>}
    </ScrollView>
  </SafeAreaView></ThemedView>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: Gutter, paddingBottom: Spacing.five, gap: Spacing.three },
  guest: { gap: Spacing.small, paddingTop: Spacing.two },
  who: { gap: 2, paddingTop: Spacing.one },
  receipt: { marginHorizontal: -6 },
  receiptHead: { marginBottom: 4 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 3, marginTop: 6 },
  statusText: { fontWeight: '600' },
  menu: { borderTopWidth: 1 },
  signOut: { marginTop: Spacing.four, alignSelf: 'center' },
});
