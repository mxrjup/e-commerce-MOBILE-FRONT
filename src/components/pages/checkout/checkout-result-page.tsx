import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatPrice } from '@/components/shared/catalog/catalog-products';
import { Receipt } from '@/components/shared/ticket/receipt';
import { ReceiptRow } from '@/components/shared/ticket/receipt-row';
import { Stamp } from '@/components/shared/ticket/stamp';
import { Button } from '@/components/shared/ui/button';
import { Icon } from '@/components/shared/ui/icon';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ThemedView } from '@/components/shared/ui/themed-view';
import { Gutter, MaxContentWidth, Spacing, Type } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { checkoutSessionId } from '@/services/checkout-payment';
import { loadOrderDetail, loadOrderHistory, type OrderDetail } from '@/services/order-status';

type CheckoutResultProps = {
  result: 'success' | 'cancel' | 'failure';
};

const stampDate = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' }).replace(/\//g, '.');
const receiptDate = (iso: string) => new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', ' ·');

/** The return from Stripe. A paid order comes back as its receipt, stamped « PAYÉ ». */
export function CheckoutResultPage({ result }: CheckoutResultProps) {
  const theme = useTheme();
  const api = useApi();
  const { user } = useAuth();
  const params = useLocalSearchParams<{ session_id?: string | string[]; reason?: string | string[] }>();
  const sessionId = checkoutSessionId(params.session_id);
  const reason = typeof params.reason === 'string' ? params.reason : '';
  const [order, setOrder] = useState<OrderDetail | null>(null);

  // The newest order of the account is the one just paid: Stripe returns no order number.
  useEffect(() => {
    if (result !== 'success' || !user) return;
    let active = true;
    void loadOrderHistory(api).then(async ({ orders }) => {
      const last = orders[0];
      if (!last) return;
      const { order: detail } = await loadOrderDetail(api, String(last.id));
      if (active && detail) setOrder(detail);
    });
    return () => { active = false; };
  }, [api, user, result]);

  if (result !== 'success') {
    const cancelled = result === 'cancel';
    return <ThemedView style={styles.root}><SafeAreaView style={styles.root}>
      <View style={styles.center}>
        <View style={[styles.badge, { backgroundColor: theme.dangerSoft }]}><Icon name="close" color={theme.danger} strokeWidth={2.2} /></View>
        <ThemedText accessibilityRole="header" style={[Type.title, styles.centerText]}>{cancelled ? 'Paiement annulé' : 'Échec du paiement'}</ThemedText>
        <ThemedText style={[Type.body, styles.centerText]} themeColor="textSecondary">
          {cancelled ? 'Le paiement n’a pas été finalisé. Votre panier vous attend, vous pouvez réessayer.' : reason || 'Impossible d’ouvrir ou de finaliser le paiement Stripe. Vous pouvez réessayer.'}
        </ThemedText>
      </View>
      <View style={styles.actions}>
        <Button label="Retour au panier" onPress={() => router.navigate('/cart')} />
      </View>
    </SafeAreaView></ThemedView>;
  }

  return <ThemedView style={styles.root}><SafeAreaView style={styles.root}>
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.head}>
        <View style={[styles.badge, { backgroundColor: theme.okSoft }]}><Icon name="check" color={theme.ok} strokeWidth={2.4} /></View>
        <ThemedText accessibilityRole="header" style={[Type.title, styles.centerText]}>Merci, c’est payé.</ThemedText>
        <ThemedText style={[Type.body, styles.centerText]} themeColor="textSecondary">Un e-mail de confirmation est parti.{'\n'}On prépare votre colis.</ThemedText>
      </View>
      {order ? <Receipt torn="both" style={styles.receipt} contentStyle={styles.paper}>
        <View style={[styles.receiptHead, { borderBottomColor: theme.borderStrong }]}>
          <ThemedText style={Type.label} themeColor="textMuted">log. · boutique en ligne</ThemedText>
          <ThemedText style={[Type.money, styles.number]}>{order.orderNumber}</ThemedText>
          <ThemedText style={Type.label} themeColor="textMuted">{receiptDate(order.createdAt)}</ThemedText>
        </View>
        {order.items.map((item, index) => <ReceiptRow key={index} label={item.quantity > 1 ? `${item.name} × ${item.quantity}` : item.name} value={formatPrice(item.price)} />)}
        <ReceiptRow label="Total TTC" value={formatPrice(order.totalInclTax)} total />
        <View style={styles.stampRow}><Stamp label="PAYÉ" date={stampDate(order.createdAt)} /></View>
      </Receipt> : !!sessionId && <ThemedText style={[Type.mono, styles.centerText]} themeColor="textMuted">Paiement Stripe confirmé</ThemedText>}
    </ScrollView>
    <View style={styles.actions}>
      <Button label="Suivre ma commande" onPress={() => order ? router.navigate({ pathname: '/orders/[id]', params: { id: String(order.id) } }) : router.navigate('/orders')} />
      <Button variant="secondary" label="Continuer mes achats" onPress={() => router.navigate('/home')} />
    </View>
  </SafeAreaView></ThemedView>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: Gutter, paddingTop: Spacing.five, paddingBottom: Spacing.four, gap: Spacing.four, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' },
  head: { alignItems: 'center', gap: Spacing.small },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.small, paddingHorizontal: Gutter },
  centerText: { textAlign: 'center' },
  badge: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  receipt: { marginHorizontal: 4 },
  paper: { paddingBottom: 20 },
  receiptHead: { alignItems: 'center', gap: 2, borderBottomWidth: 1.5, borderStyle: 'dashed', paddingBottom: 10, marginBottom: 8 },
  number: { fontSize: 14 },
  stampRow: { alignItems: 'flex-end', marginTop: 16, marginRight: 4 },
  actions: { paddingHorizontal: Gutter, paddingBottom: Spacing.small, gap: Spacing.small },
});
