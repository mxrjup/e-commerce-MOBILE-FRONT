import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { formatPrice } from '@/components/shared/catalog/catalog-products';
import { FreeShippingGauge } from '@/components/shared/ticket/free-shipping-gauge';
import { Leader } from '@/components/shared/ticket/leader';
import { Receipt } from '@/components/shared/ticket/receipt';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { Type } from '@/constants/theme';
import type { ShippingSettings } from '@/services/store-settings';

/**
 * The cart as a receipt torn off the till, floating over the bottom of the
 * catalog: article count, total, and the way to free shipping. Opens the cart.
 */
export function MiniCartReceipt({ count, total, settings }: { count: number; total: number; settings: ShippingSettings | null }) {
  if (count === 0) return null;
  const missing = settings ? Math.max(0, Math.round((settings.freeShippingThreshold - total) * 100) / 100) : null;
  const shipping = missing === null ? 'Voir le panier' : missing === 0 ? 'Livraison offerte' : `Livraison offerte dans ${formatPrice(missing)}`;
  return <Pressable accessibilityRole="button" accessibilityLabel={`Panier, ${count} article${count > 1 ? 's' : ''}, ${formatPrice(total)}. ${shipping}`}
    onPress={() => router.navigate('/cart')} style={({ pressed }) => [styles.wrap, { opacity: pressed ? 0.9 : 1 }]}>
    <Receipt contentStyle={styles.paper}>
      <View style={styles.row}>
        <ThemedText style={Type.label} themeColor="textMuted">Panier · {count} article{count > 1 ? 's' : ''}</ThemedText>
        <Leader />
        <ThemedText style={Type.label} themeColor="textMuted">Total TTC</ThemedText>
      </View>
      <View style={styles.row}>
        <ThemedText style={Type.small} themeColor={missing === 0 ? 'ok' : 'textSecondary'}>{shipping}</ThemedText>
        <Leader />
        <ThemedText style={Type.moneyLarge}>{formatPrice(total)}</ThemedText>
      </View>
      {settings && <View style={styles.gauge}><FreeShippingGauge subtotal={total} threshold={settings.freeShippingThreshold} /></View>}
    </Receipt>
  </Pressable>;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, bottom: 12 },
  paper: { paddingVertical: 10, borderBottomLeftRadius: 8, borderBottomRightRadius: 8, elevation: 6, shadowColor: '#141414', shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 8 } },
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  gauge: { marginTop: 8 },
});
