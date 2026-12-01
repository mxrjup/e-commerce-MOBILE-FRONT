import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { type ApiCart, type CartLine, type SuggestedAccessory, calculateCartTotals, cartLines, getLineTotalInclTax, suggestedAccessories } from '@/components/pages/cart/cart-logic';
import { formatPrice, ProductImage } from '@/components/shared/catalog/catalog-products';
import { FreeShippingGauge } from '@/components/shared/ticket/free-shipping-gauge';
import { Leader } from '@/components/shared/ticket/leader';
import { Receipt } from '@/components/shared/ticket/receipt';
import { ReceiptRow } from '@/components/shared/ticket/receipt-row';
import { Button } from '@/components/shared/ui/button';
import { Icon } from '@/components/shared/ui/icon';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ThemedView } from '@/components/shared/ui/themed-view';
import { Gutter, Radius, Spacing, Type } from '@/constants/theme';
import { useShippingSettings } from '@/hooks/use-shipping-settings';
import { calculateShippingCost } from '@/services/store-settings';
import { useApi } from '@/hooks/use-api';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/hooks/use-auth';

export function CartPage() {
  const theme = useTheme();
  const api = useApi();
  const { user } = useAuth();
  const [items, setItems] = useState<CartLine[]>([]);
  const [suggestions, setSuggestions] = useState<SuggestedAccessory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const settings = useShippingSettings();

  // Lines and suggestions come from the same cart response, so they always match.
  const showCart = useCallback((data: ApiCart | null | undefined) => {
    setItems(cartLines(data?.items));
    setSuggestions(suggestedAccessories(data));
    setError('');
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      setLoading(true);
      // Reading the cart must not trigger a merge. The gateway currently forwards
      // X-Auth-Subject, whereas the merge endpoint still requires X-User-Id.
      showCart(await api.get<ApiCart>('/api/cart', { auth: Boolean(user) }));
    } catch (cause) {
      setItems([]);
      setSuggestions([]);
      setError(cause instanceof Error ? cause.message : 'Le panier est indisponible pour le moment.');
    } finally {
      setLoading(false);
    }
  }, [api, user, showCart]);

  useFocusEffect(
    useCallback(() => {
      void refreshCart();
    }, [refreshCart]),
  );

  const { subtotal, totalItems } = useMemo(() => calculateCartTotals(items), [items]);

  // Each change answers with the new cart: show it, or read it again if the answer is not one.
  async function showChanged(data: ApiCart | null | undefined) {
    if (Array.isArray(data?.items)) showCart(data);
    else await refreshCart();
  }

  async function addItem(item: SuggestedAccessory) {
    setBusy(true);
    try {
      await showChanged(await api.post<ApiCart>('/api/cart/items', { variantId: item.variantId, quantity: 1 }, { auth: Boolean(user) }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible d’ajouter cet article.');
    } finally {
      setBusy(false);
    }
  }

  async function updateQuantity(itemId: number, nextQuantity: number) {
    const currentItem = items.find((item) => item.id === itemId);
    if (!currentItem) return;

    setBusy(true);
    try {
      if (nextQuantity <= 0) {
        await showChanged(await api.delete<ApiCart>(`/api/cart/items/${itemId}`, { auth: Boolean(user) }));
        return;
      }

      await showChanged(await api.patch<ApiCart>(`/api/cart/items/${itemId}`, { quantity: nextQuantity }, { auth: Boolean(user) }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de mettre à jour le panier.');
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(itemId: number) {
    setBusy(true);
    try {
      await showChanged(await api.delete<ApiCart>(`/api/cart/items/${itemId}`, { auth: Boolean(user) }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de supprimer cet article.');
    } finally {
      setBusy(false);
    }
  }

  const shipping = settings ? calculateShippingCost('STANDARD', subtotal, settings) : null;
  const vat = Math.round(items.reduce((sum, item) => { const total = getLineTotalInclTax(item); return sum + total - total / (1 + item.vatRate / 100); }, 0) * 100) / 100;
  const total = subtotal + (shipping ?? 0);
  const missing = settings ? Math.max(0, Math.round((settings.freeShippingThreshold - subtotal) * 100) / 100) : 0;
  const date = new Date().toLocaleDateString('fr-FR');

  return <ThemedView style={styles.root}><SafeAreaView edges={['top']} style={styles.root}>
    <View style={styles.titleRow}>
      <ThemedText accessibilityRole="header" style={Type.title}>Panier</ThemedText>
      <ThemedText style={Type.label} themeColor="textMuted">{totalItems} article{totalItems > 1 ? 's' : ''}</ThemedText>
    </View>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {loading ? <ThemedText style={[Type.body, styles.gutter]} themeColor="textSecondary">Chargement du panier…</ThemedText> : <>
        {error ? <View style={[styles.notice, { backgroundColor: theme.dangerSoft }]}><ThemedText style={Type.small} themeColor="danger">{error}</ThemedText></View> : null}

        {items.length === 0 ? <View style={[styles.empty, styles.gutter]}>
          <Icon name="bag" size={40} color={theme.borderStrong} />
          <ThemedText style={Type.heading}>Votre panier est vide.</ThemedText>
          <ThemedText style={Type.body} themeColor="textSecondary">Les articles que vous ajoutez s’affichent ici, avec leur ticket.</ThemedText>
          <Button label="Explorer le catalogue" onPress={() => router.navigate('/catalog')} style={styles.emptyButton} />
        </View> : <>
          <View style={[styles.lines, { borderTopColor: theme.border }]}>
            {items.map((item) => <View key={item.id} style={[styles.line, { borderBottomColor: theme.border }]}>
              <View style={[styles.thumb, { borderColor: theme.border }]}><ProductImage uri={item.imageUrl} style={styles.thumbImage} compact /></View>
              <View style={styles.lineBody}>
                <ThemedText style={styles.lineName}>{item.name}</ThemedText>
                {!item.available && <ThemedText style={Type.small} themeColor="danger">Indisponible</ThemedText>}
                <View style={styles.lineControls}>
                  <View style={[styles.stepper, { borderColor: theme.borderStrong }]}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Retirer 1 ${item.name}`} disabled={busy} onPress={() => void updateQuantity(item.id, item.quantity - 1)} style={({ pressed }) => [styles.step, { opacity: pressed || busy ? 0.5 : 1 }]}>
                      <Icon name="minus" size={18} color={theme.textSecondary} />
                    </Pressable>
                    <ThemedText testID={`cart-quantity-${item.id}`} style={[Type.money, styles.quantity]}>{item.quantity}</ThemedText>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Ajouter 1 ${item.name}`} disabled={busy} onPress={() => void updateQuantity(item.id, item.quantity + 1)} style={({ pressed }) => [styles.step, { opacity: pressed || busy ? 0.5 : 1 }]}>
                      <Icon name="plus" size={18} color={theme.textSecondary} />
                    </Pressable>
                  </View>
                  <ThemedText style={Type.money}>{formatPrice(getLineTotalInclTax(item))}</ThemedText>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={`Supprimer ${item.name}`} disabled={busy} onPress={() => void removeItem(item.id)} hitSlop={10} style={({ pressed }) => [styles.remove, { opacity: pressed || busy ? 0.5 : 1 }]}>
                  <ThemedText style={[Type.small, styles.removeText]} themeColor="textMuted">Supprimer</ThemedText>
                </Pressable>
              </View>
            </View>)}
          </View>

          <Receipt torn="both" style={styles.receipt}>
            <View style={[styles.receiptHead, { borderBottomColor: theme.borderStrong }]}>
              <ThemedText style={Type.label} themeColor="textMuted">log. · votre ticket</ThemedText>
              <ThemedText style={Type.label} themeColor="textMuted">{date}</ThemedText>
            </View>
            <View accessible accessibilityLabel={`Sous-total : ${formatPrice(subtotal)}`} style={styles.subtotal}>
              <ThemedText style={Type.small} themeColor="textSecondary">Sous-total</ThemedText>
              <Leader />
              <ThemedText testID="cart-subtotal" style={Type.money}>{formatPrice(subtotal)}</ThemedText>
            </View>
            {shipping !== null && <ReceiptRow label="Livraison standard" value={shipping === 0 ? 'offerte' : formatPrice(shipping)} tone={shipping === 0 ? 'ok' : 'default'} />}
            <ReceiptRow label="Total TTC" value={formatPrice(total)} total />
            <ThemedText style={[Type.mono, styles.vat]} themeColor="textMuted">dont TVA · {formatPrice(vat)}</ThemedText>
            {settings && missing > 0 && <View style={styles.gauge}>
              <ThemedText style={Type.small} themeColor="textSecondary">Plus que {formatPrice(missing)} pour la livraison offerte.</ThemedText>
              <FreeShippingGauge subtotal={subtotal} threshold={settings.freeShippingThreshold} />
            </View>}
          </Receipt>
          <ThemedText style={[Type.caption, styles.gutter]} themeColor="textMuted">Le mode de livraison se choisit à l’étape suivante.</ThemedText>
        </>}

        {/* Les accessoires des produits du panier, renvoyes avec le panier : sans accessoire, pas de section. */}
        {suggestions.length > 0 && <View style={styles.suggestions}>
          <ThemedText accessibilityRole="header" style={[Type.label, styles.gutter]} themeColor="textMuted">Accessoires suggérés</ThemedText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recommendationList}>
            {suggestions.map((item) => <View key={item.variantId} style={[styles.recommendation, { borderColor: theme.border }]}>
              <ProductImage uri={item.imageUrl} style={styles.recommendationImage} compact />
              <ThemedText style={styles.recommendationName} numberOfLines={2}>{item.name}</ThemedText>
              {!item.available && <ThemedText style={Type.caption} themeColor="danger">Indisponible</ThemedText>}
              <View style={styles.recommendationFooter}>
                <ThemedText style={Type.money}>{formatPrice(item.priceInclTax)}</ThemedText>
                <Pressable accessibilityRole="button" accessibilityLabel={`Ajouter ${item.name}`} accessibilityState={{ disabled: busy || !item.available }} disabled={busy || !item.available} onPress={() => void addItem(item)}
                  style={({ pressed }) => [styles.addButton, { backgroundColor: theme.accent, opacity: !item.available ? 0.4 : pressed || busy ? 0.8 : 1 }]}>
                  <Icon name="plus" size={18} color={theme.onAccent} strokeWidth={2.2} />
                </Pressable>
              </View>
            </View>)}
          </ScrollView>
        </View>}
      </>}
    </ScrollView>
    {items.length > 0 && <View style={[styles.footer, { borderTopColor: theme.border, backgroundColor: theme.background }]}>
      <Button label="Passer commande" trailing={formatPrice(total)} disabled={busy} onPress={() => router.navigate('/checkout' as never)} />
      <View style={styles.secure}><Icon name="lock" size={14} color={theme.textMuted} /><ThemedText style={Type.caption} themeColor="textMuted">Paiement sécurisé par Stripe</ThemedText></View>
    </View>}
  </SafeAreaView></ThemedView>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  gutter: { paddingHorizontal: Gutter },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: Gutter, paddingTop: Spacing.small, paddingBottom: Spacing.small },
  content: { gap: Spacing.three, paddingBottom: Spacing.five },
  notice: { marginHorizontal: Gutter, borderRadius: Radius.control, padding: 12 },
  empty: { alignItems: 'flex-start', gap: Spacing.two, paddingTop: Spacing.five },
  emptyButton: { alignSelf: 'stretch', marginTop: Spacing.small },
  lines: { borderTopWidth: 1 },
  line: { flexDirection: 'row', gap: 14, paddingHorizontal: Gutter, paddingVertical: 14, borderBottomWidth: 1 },
  thumb: { width: 76, height: 76, borderRadius: Radius.control, borderWidth: 1, padding: 6 },
  thumbImage: { width: '100%', height: '100%' },
  lineBody: { flex: 1, gap: 4 },
  lineName: { fontSize: 15, lineHeight: 20, fontWeight: '500' },
  lineControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 20, height: 40 },
  step: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  quantity: { minWidth: 20, textAlign: 'center' },
  remove: { alignSelf: 'flex-start', marginTop: 6, minHeight: 24, justifyContent: 'center' },
  removeText: { textDecorationLine: 'underline' },
  receipt: { marginHorizontal: 14 },
  receiptHead: { flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1.5, borderStyle: 'dashed', paddingBottom: 10, marginBottom: 6 },
  subtotal: { flexDirection: 'row', alignItems: 'flex-end', paddingVertical: 3 },
  vat: { fontSize: 11.5, textAlign: 'right', marginTop: 2 },
  gauge: { gap: 6, marginTop: 12 },
  suggestions: { gap: Spacing.small, marginTop: Spacing.two },
  recommendationList: { gap: 12, paddingHorizontal: Gutter },
  recommendation: { width: 160, borderWidth: 1, borderRadius: Radius.panel, padding: 12, gap: 6 },
  recommendationImage: { width: '100%', height: 84 },
  recommendationName: { fontSize: 14, lineHeight: 18, fontWeight: '500', minHeight: 36 },
  recommendationFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  addButton: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  footer: { borderTopWidth: 1, paddingHorizontal: Gutter, paddingTop: Spacing.small, paddingBottom: Spacing.small, gap: 6 },
  secure: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
});
