import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type ImageStyle, type StyleProp } from 'react-native';
import { Choice } from '@/components/shared/forms/choice';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ControlSize, Fonts, Gutter, Radius, Spacing, Type } from '@/constants/theme';
import { Leader } from '@/components/shared/ticket/leader';
import { Button } from '@/components/shared/ui/button';
import { Icon } from '@/components/shared/ui/icon';
import { useApi } from '@/hooks/use-api';
import { useTheme } from '@/hooks/use-theme';
import { getApiErrorMessage } from '@/services/api-client';
import { createCatalogApi } from '@/services/catalog-api';
import { cardRating, type ProductCard, type ProductFilters, type ProductPageResponse } from '@/services/product-list';

/** « 1 234,50 € » with ordinary spaces, as on the receipts. */
export const formatPrice = (price: number) => `${price.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')} €`;

/**
 * A product photo (http(s) only, shown whole), or the catalog placeholder when
 * there is none or it fails to load. Shared by the catalog cards and the cart.
 */
export function ProductImage({ uri, style, compact = false }: { uri: string | null | undefined; style: StyleProp<ImageStyle>; compact?: boolean }) {
  const theme = useTheme();
  const [failed, setFailed] = useState(false);
  return uri && /^https?:\/\//i.test(uri) && !failed
    ? <Image source={{ uri }} contentFit="contain" style={style} onError={() => setFailed(true)} />
    : <View style={[style, styles.emptyImage, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText themeColor="textSecondary" style={compact ? styles.compactPlaceholder : undefined}>Image indisponible</ThemedText>
    </View>;
}

/**
 * A catalog card: a cell of the hairline grid. Photo, brand, name, then the
 * price on a till line (« dès ······ 99,12 € »), the old price struck under it
 * and the rating. Compact (an accessory): photo, name, price.
 */
export function ProductLink({ product, compact = false }: { product: ProductCard; compact?: boolean }) {
  const theme = useTheme();
  const rating = cardRating(product);
  const reduced = product.regularPriceInclTax !== null && product.regularPriceInclTax > product.priceInclTax;
  const discount = reduced ? Math.round((1 - product.priceInclTax / product.regularPriceInclTax!) * 100) : 0;
  return <Pressable accessibilityRole="button" accessibilityLabel={`Voir ${product.title}`}
    onPress={() => router.push({ pathname: '/product/[id]', params: { id: product.slug } })}
    style={({ pressed }) => [styles.cell, compact && styles.compactCell, { opacity: pressed ? 0.7 : 1 }]}>
    <View>
      <ProductImage uri={product.imageUrl} style={compact ? styles.compactImage : styles.image} compact={compact} />
      {discount > 0 && <View style={[styles.flag, { borderColor: theme.danger, backgroundColor: theme.background }]}>
        <ThemedText style={[styles.flagText, { color: theme.danger }]}>−{discount} %</ThemedText>
      </View>}
    </View>
    {!compact && <ThemedText style={Type.label} themeColor="textMuted" numberOfLines={1}>{product.brand.name}</ThemedText>}
    <ThemedText style={compact ? styles.compactName : styles.name} numberOfLines={2}>{product.title}</ThemedText>
    <View style={styles.priceRow}>
      <ThemedText style={Type.small} themeColor="textMuted">{product.variantCount > 1 ? 'dès' : 'prix'}</ThemedText>
      <Leader />
      <ThemedText style={Type.money}>{formatPrice(product.priceInclTax)}</ThemedText>
    </View>
    {reduced && <ThemedText style={[Type.mono, styles.oldPrice]} themeColor="textMuted">{formatPrice(product.regularPriceInclTax!)}</ThemedText>}
    {!compact && rating && <View style={styles.rating} accessible accessibilityLabel={rating.label}>
      <Icon name="star" size={12} color={theme.text} filled strokeWidth={0} />
      <ThemedText style={Type.caption} themeColor="textMuted">{rating.text.replace('★ ', '').replace(/\((\d+) avis\)/, '· $1 avis')}</ThemedText>
    </View>}
    {!product.available && <ThemedText style={Type.caption} themeColor="danger">Indisponible</ThemedText>}
  </Pressable>;
}

/** The hairline grid: two cells a row, the rules drawn by the cells themselves. */
export function ProductGrid({ products, compact = false }: { products: ProductCard[]; compact?: boolean }) {
  const theme = useTheme();
  return <View style={[styles.grid, { borderTopColor: theme.border }]}>
    {products.map((product, index) => <View key={product.id} style={[styles.slot, {
      borderBottomColor: theme.border, borderRightColor: theme.border, borderRightWidth: index % 2 === 0 ? 1 : 0,
      paddingLeft: index % 2 === 0 ? (compact ? 0 : Gutter) : 14, paddingRight: index % 2 === 0 ? 14 : (compact ? 0 : Gutter),
    }]}><ProductLink product={product} compact={compact} /></View>)}
  </View>;
}

// A bounded page (12 cards), embedded in the existing screen ScrollView. Pages
// replace one another; never accumulate an unbounded nested list of products.
export function CatalogProducts({ filters = {}, title }: { filters?: ProductFilters; title?: string }) {
  return <ProductResults key={JSON.stringify([filters.category, filters.brand, filters.universe])} filters={filters} title={title} />;
}

function ProductResults({ filters, title }: { filters: ProductFilters; title?: string }) {
  const { category, brand, universe } = filters;
  const client = useApi();
  const api = useMemo(() => createCatalogApi(client), [client]);
  const theme = useTheme();
  const [page, setPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([category, brand, universe, page, attempt]);
  const [state, setState] = useState<{ key: string; data?: ProductPageResponse; error?: string }>();
  useEffect(() => {
    let active = true;
    let timedOut = false;
    const controller = new AbortController();
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 15000);
    api.products({ category, brand, universe }, page, controller.signal).then(data => {
      if (active) setState({ key, data });
    }).catch(cause => {
      if (active) setState({ key, error: getApiErrorMessage(cause, timedOut) });
    }).finally(() => clearTimeout(timer));
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [api, category, brand, universe, page, key]);
  const current = state?.key === key ? state : undefined;
  const data = current?.data;
  return <View style={styles.section}>
    <View style={styles.head}>
      <ThemedText accessibilityRole="header" style={Type.heading}>{title ?? 'Tous les articles'}</ThemedText>
      {data && <ThemedText testID="catalog-result-count" accessibilityLiveRegion="polite" style={Type.mono} themeColor="textMuted">{data.totalElements} article{data.totalElements !== 1 ? 's' : ''}</ThemedText>}
    </View>
    {!current && <View accessibilityLiveRegion="polite" style={styles.state}><ActivityIndicator color={theme.accent} /><ThemedText themeColor="textSecondary">Chargement des articles…</ThemedText></View>}
    {current?.error && <View style={styles.state}><ThemedText accessibilityRole="alert">{current.error}</ThemedText><Choice label="Réessayer les articles" onPress={() => setAttempt(n => n + 1)} /></View>}
    {data && <>
      {!data.content.length && <ThemedText style={styles.state} themeColor="textSecondary">Aucun article ne correspond à cette sélection.</ThemedText>}
      {data.content.length > 0 && <ProductGrid products={data.content} />}
    </>}
    {!!data && data.totalPages > 1 && <View style={styles.pagination}>
      <Button variant="secondary" label="Précédente" accessibilityLabel="Page précédente" disabled={page === 0} onPress={() => setPage(p => p - 1)} style={styles.pageButton} />
      <ThemedText style={Type.mono} themeColor="textSecondary">{page + 1} / {data.totalPages}</ThemedText>
      <Button variant="secondary" label="Suivante" accessibilityLabel="Page suivante" disabled={page + 1 >= data.totalPages} onPress={() => setPage(p => p + 1)} style={styles.pageButton} />
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: Spacing.small },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: Gutter },
  state: { paddingHorizontal: Gutter, gap: Spacing.two },
  grid: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1 },
  slot: { width: '50%', borderBottomWidth: 1, paddingTop: 12, paddingBottom: 16 },
  cell: { gap: 3 },
  compactCell: { gap: 2 },
  image: { width: '100%', height: 132, marginBottom: 8 },
  compactImage: { width: '100%', height: 96, marginBottom: 6 },
  flag: { position: 'absolute', left: 0, top: 0, borderWidth: 1, borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 },
  flagText: { fontFamily: Fonts.monoStrong, fontSize: 11, lineHeight: 15 },
  name: { fontSize: 15, lineHeight: 19, fontWeight: '500', minHeight: 38, marginBottom: 4 },
  compactName: { fontSize: 14, lineHeight: 18, fontWeight: '500' },
  priceRow: { flexDirection: 'row', alignItems: 'flex-end' },
  oldPrice: { fontSize: 11.5, textAlign: 'right', textDecorationLine: 'line-through' },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  emptyImage: { alignItems: 'center', justifyContent: 'center', borderRadius: Radius.control },
  compactPlaceholder: { fontSize: 11, lineHeight: 14, textAlign: 'center' },
  pagination: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two, paddingHorizontal: Gutter, paddingTop: Spacing.small },
  pageButton: { minHeight: ControlSize.touch, paddingHorizontal: 16 },
});
