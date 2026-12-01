import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatPrice } from '@/components/shared/catalog/catalog-products';
import { Choice } from '@/components/shared/forms/choice';
import { AppHeader } from '@/components/shared/navigation/app-header';
import { OrderTimeline } from '@/components/shared/ticket/order-timeline';
import { Receipt } from '@/components/shared/ticket/receipt';
import { ReceiptRow } from '@/components/shared/ticket/receipt-row';
import { Icon } from '@/components/shared/ui/icon';
import { ListRow } from '@/components/shared/ui/list-row';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ThemedView } from '@/components/shared/ui/themed-view';
import { Fonts, Gutter, LoginTypography, MaxContentWidth, Spacing, Type } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';
import { useTheme } from '@/hooks/use-theme';
import { formatOrderDate, getTrackingLabel, getTrackingTimeline, loadOrderDetail, type OrderDetail } from '@/services/order-status';

export function OrderDetailPage() {
  const theme = useTheme();
  const api = useApi();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const numericId = typeof id === 'string' ? id : Array.isArray(id) ? id[0] : '';
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ id: string; api: typeof api; attempt: number; order: OrderDetail | null; error: string }>();
  const current = result?.id === numericId && result.api === api && result.attempt === attempt ? result : undefined;
  const order = numericId ? current?.order : null;
  const loading = !!numericId && !current;
  const error = current?.error ?? '';

  useEffect(() => {
    if (!numericId) return;
    let active = true;
    void loadOrderDetail(api, numericId).then((loaded) => {
      if (active) setResult({ id: numericId, api, attempt, ...loaded });
    });
    return () => { active = false; };
  }, [api, numericId, attempt]);

  if (loading) {
    return <ThemedView style={styles.root}><SafeAreaView style={styles.root}><View style={styles.centered}><AppHeader back padded={false} /><ThemedText style={LoginTypography.body}>Chargement du suivi…</ThemedText></View></SafeAreaView></ThemedView>;
  }

  if (error) {
    return <ThemedView style={styles.root}><SafeAreaView style={styles.root}>
      <View style={styles.centered}>
        <AppHeader back padded={false} />
        <ThemedText accessibilityRole="header" style={LoginTypography.title}>Suivi indisponible</ThemedText>
        <ThemedText style={LoginTypography.body}>{error}</ThemedText>
        <Choice label="Réessayer" onPress={() => setAttempt(value => value + 1)} />
      </View>
    </SafeAreaView></ThemedView>;
  }

  if (!order) {
    return <ThemedView style={styles.root}><SafeAreaView style={styles.root}>
      <View style={styles.centered}>
        <AppHeader back padded={false} />
        <ThemedText accessibilityRole="header" style={LoginTypography.title}>Commande introuvable</ThemedText>
        <ThemedText style={LoginTypography.body}>Cette commande n’est plus disponible dans l’historique.</ThemedText>
        <Choice label="Retour à l’historique" onPress={() => router.canGoBack() ? router.back() : router.replace('/orders')} />
      </View>
    </SafeAreaView></ThemedView>;
  }

  const timeline = getTrackingTimeline(order.status, order.createdAt);
  const tracking = getTrackingLabel(order);

  return <ThemedView style={styles.root}><SafeAreaView style={styles.root}>
    <AppHeader back onBack={() => router.canGoBack() ? router.back() : router.replace('/orders')} />
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.head}>
        <ThemedText style={Type.label} themeColor="textMuted">Commande</ThemedText>
        <ThemedText accessibilityRole="header" style={styles.number}>{order.orderNumber}</ThemedText>
        <ThemedText style={Type.small} themeColor="textSecondary">Passée le {formatOrderDate(order.createdAt)} · {order.itemCount} article{order.itemCount > 1 ? 's' : ''} · <ThemedText style={[Type.mono, { color: theme.text }]}>{formatPrice(order.totalInclTax)}</ThemedText></ThemedText>
        {order.status === 'CANCELLED' && <View style={[styles.cancelled, { backgroundColor: theme.dangerSoft }]}><ThemedText style={Type.small} themeColor="danger">Commande annulée</ThemedText></View>}
      </View>

      {order.status !== 'CANCELLED' && <OrderTimeline steps={timeline} hints={{
        IN_PREPARATION: 'On emballe vos articles',
        SHIPPED: order.trackingNumber ? 'Colis remis au transporteur' : 'Transporteur et suivi à venir',
        DELIVERED: 'Date donnée à l’expédition',
      }} />}

      <View style={[styles.links, { borderTopColor: theme.border }]}>
        {!!order.invoiceUrl && <ListRow icon="receipt" label="Facture" onPress={() => void Linking.openURL(order.invoiceUrl!)} />}
        <View style={[styles.delivery, { borderBottomColor: theme.border }]} accessible accessibilityLabel={`Livraison ${order.deliveryMode}. ${tracking ?? ''}. ${order.shippingAddress}`}>
          <Icon name="truck" size={22} color={theme.text} />
          <View style={styles.deliveryText}>
            <ThemedText style={[Type.body, styles.strong]}>Livraison · {order.deliveryMode}</ThemedText>
            {!!tracking && <ThemedText style={Type.mono} themeColor="textSecondary">{tracking}</ThemedText>}
            <ThemedText style={Type.small} themeColor="textSecondary">{order.shippingAddress}</ThemedText>
          </View>
        </View>
        <ListRow icon="chat" label="Un souci ? Contacter le SAV" onPress={() => router.navigate({ pathname: '/support/new', params: { orderId: String(order.id), orderNumber: order.orderNumber } })} />
      </View>

      <View style={styles.block}>
        <ThemedText accessibilityRole="header" style={Type.heading}>Articles</ThemedText>
        <Receipt torn="both" style={styles.receipt}>
          {order.items.map((item, index) => <ReceiptRow key={`${order.id}-${index}`} label={item.quantity > 1 ? `${item.name} × ${item.quantity}` : item.name} value={formatPrice(item.price)} />)}
          <ReceiptRow label="Total TTC" value={formatPrice(order.totalInclTax)} total />
        </Receipt>
      </View>
    </ScrollView>
  </SafeAreaView></ThemedView>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', gap: 24, padding: 24 },
  content: { paddingHorizontal: Gutter, paddingBottom: Spacing.five, gap: Spacing.four, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' },
  head: { gap: 4 },
  number: { fontFamily: Fonts.monoStrong, fontSize: 24, lineHeight: 30, letterSpacing: -0.5 },
  cancelled: { alignSelf: 'flex-start', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, marginTop: 6 },
  links: { borderTopWidth: 1 },
  delivery: { flexDirection: 'row', gap: 14, paddingVertical: 14, borderBottomWidth: 1 },
  deliveryText: { flex: 1, gap: 2 },
  strong: { fontWeight: '500' },
  block: { gap: Spacing.small },
  receipt: { marginHorizontal: -6 },
});
