import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatPrice, ProductImage } from '@/components/shared/catalog/catalog-products';
import { AppHeader } from '@/components/shared/navigation/app-header';
import { MiniCartReceipt } from '@/components/shared/ticket/mini-cart-receipt';
import { Receipt } from '@/components/shared/ticket/receipt';
import { ReceiptRow } from '@/components/shared/ticket/receipt-row';
import { Icon } from '@/components/shared/ui/icon';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ThemedView } from '@/components/shared/ui/themed-view';
import { ControlSize, Fonts, Gutter, Radius, Spacing, Type } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';
import { useCartSummary } from '@/hooks/use-cart-summary';
import { useShippingSettings } from '@/hooks/use-shipping-settings';
import { useTheme } from '@/hooks/use-theme';
import { createCatalogApi } from '@/services/catalog-api';
import type { ProductCard } from '@/services/product-list';

const today = () => new Date().toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');

/**
 * The front page, kept like the till's journal of the day: the date, the best
 * reduction currently in the catalog on its receipt, then the shelves.
 */
export function HomePage() {
  const theme = useTheme();
  const client = useApi();
  const api = useMemo(() => createCatalogApi(client), [client]);
  const { user } = useAuth();
  const cart = useCartSummary();
  const settings = useShippingSettings();
  const [products, setProducts] = useState<ProductCard[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.products({}, 0, controller.signal, 50).then(page => setProducts(page.content)).catch(() => setError(true));
    return () => controller.abort();
  }, [api]);

  const deal = useMemo(() => {
    const reduced = (products ?? []).filter(p => p.available && p.regularPriceInclTax !== null && p.regularPriceInclTax > p.priceInclTax);
    return reduced.sort((a, b) => b.regularPriceInclTax! / b.priceInclTax - a.regularPriceInclTax! / a.priceInclTax)[0];
  }, [products]);
  // One cell per shelf, illustrated with the photo of its first product.
  const shelves = useMemo(() => {
    const seen = new Map<string, ProductCard>();
    for (const product of products ?? []) if (product.imageUrl && !seen.has(product.category.slug)) seen.set(product.category.slug, product);
    return [...seen.values()].slice(0, 9);
  }, [products]);
  const discount = deal ? Math.round((1 - deal.priceInclTax / deal.regularPriceInclTax!) * 100) : 0;

  return <ThemedView style={styles.root}><SafeAreaView edges={['top']} style={styles.root}>
    <AppHeader cartCount={cart.count} />
    <ScrollView contentContainerStyle={[styles.content, cart.count > 0 && styles.withReceipt]}>
      <View style={styles.gutter}>
        <ThemedText style={Type.label} themeColor="textMuted">Journal · {today()}</ThemedText>
        <ThemedText accessibilityRole="header" style={[Type.title, styles.title]}>
          {user ? 'Bon retour.' : 'Bienvenue chez log.'}{deal ? '\nVoici l’affaire du jour.' : ''}
        </ThemedText>
      </View>

      <Pressable accessibilityRole="button" accessibilityLabel="Rechercher des produits" onPress={() => router.navigate('/search')}
        style={({ pressed }) => [styles.search, { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.75 : 1 }]}>
        <Icon name="search" size={20} color={theme.textMuted} />
        <ThemedText style={Type.body} themeColor="textMuted">Rechercher un produit, une marque</ThemedText>
      </Pressable>

      {deal && <Pressable accessibilityRole="button" accessibilityLabel={`Voir ${deal.title}, ${formatPrice(deal.priceInclTax)} au lieu de ${formatPrice(deal.regularPriceInclTax!)}`}
        onPress={() => router.push({ pathname: '/product/[id]', params: { id: deal.slug } })}
        style={({ pressed }) => [styles.deal, { borderColor: theme.border, opacity: pressed ? 0.8 : 1 }]}>
        <View style={styles.dealTop}>
          <View style={styles.dealText}>
            <ThemedText style={[Type.label, { color: theme.danger }]}>−{discount} % · Bon plan</ThemedText>
            <ThemedText style={styles.dealName}>{deal.title}</ThemedText>
            <ThemedText style={Type.small} themeColor="textMuted">{deal.brand.name} · {deal.category.name}</ThemedText>
          </View>
          <ProductImage uri={deal.imageUrl} style={styles.dealImage} />
        </View>
        <Receipt torn="top" contentStyle={styles.dealReceipt}>
          <ReceiptRow label="Prix" value={formatPrice(deal.regularPriceInclTax!)} struck />
          <ReceiptRow label="Aujourd’hui" value={formatPrice(deal.priceInclTax)} total />
        </Receipt>
      </Pressable>}

      {error && <ThemedText style={[Type.body, styles.gutter]} themeColor="textSecondary">Le catalogue ne répond pas pour le moment.</ThemedText>}

      {shelves.length > 0 && <>
        <View style={[styles.sectionHead, styles.gutter]}>
          <ThemedText accessibilityRole="header" style={Type.heading}>Rubriques</ThemedText>
          <Pressable accessibilityRole="button" accessibilityLabel="Explorer le catalogue" onPress={() => router.navigate('/catalog')} hitSlop={12}>
            <ThemedText style={[Type.small, styles.link, { color: theme.accent }]}>Tout voir</ThemedText>
          </Pressable>
        </View>
        <View style={[styles.shelves, { borderTopColor: theme.border }]}>
          {shelves.map((product, index) => <Pressable key={product.category.slug} accessibilityRole="button" accessibilityLabel={`Rubrique ${product.category.name}`}
            onPress={() => router.push({ pathname: '/catalog/[kind]/[slug]', params: { kind: 'categories', slug: product.category.slug } })}
            style={({ pressed }) => [styles.shelf, { borderColor: theme.border, borderRightWidth: index % 3 === 2 ? 0 : 1, opacity: pressed ? 0.6 : 1 }]}>
            <ProductImage uri={product.imageUrl} style={styles.shelfImage} compact />
            <ThemedText style={[Type.small, styles.shelfName]} numberOfLines={1}>{product.category.name}</ThemedText>
          </Pressable>)}
        </View>
      </>}
    </ScrollView>
    <MiniCartReceipt count={cart.count} total={cart.total} settings={settings} />
  </SafeAreaView></ThemedView>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { gap: Spacing.three, paddingBottom: Spacing.five },
  withReceipt: { paddingBottom: 130 },
  gutter: { paddingHorizontal: Gutter },
  title: { marginTop: 6 },
  search: { marginHorizontal: Gutter, minHeight: ControlSize.input, borderRadius: 25, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  deal: { marginHorizontal: Gutter, borderWidth: 1, borderRadius: Radius.card, overflow: 'hidden' },
  dealTop: { flexDirection: 'row', alignItems: 'center', padding: 16, paddingBottom: 6, gap: 8 },
  dealText: { flex: 1, gap: 3 },
  dealName: { fontSize: 19, lineHeight: 23, fontWeight: '600', letterSpacing: -0.4 },
  dealImage: { width: 118, height: 108 },
  dealReceipt: { paddingTop: 8, paddingBottom: 12 },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: Spacing.two },
  link: { fontWeight: '600' },
  shelves: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1 },
  shelf: { width: '33.333%', borderBottomWidth: 1, alignItems: 'center', paddingVertical: 12, gap: 6 },
  shelfImage: { width: 64, height: 50 },
  shelfName: { fontWeight: '500', fontFamily: Fonts.sans },
});
