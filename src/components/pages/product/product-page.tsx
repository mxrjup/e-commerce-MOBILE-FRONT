import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Choice } from '@/components/shared/forms/choice';
import { AppHeader } from '@/components/shared/navigation/app-header';
import { Leader } from '@/components/shared/ticket/leader';
import { Receipt } from '@/components/shared/ticket/receipt';
import { ReceiptRow } from '@/components/shared/ticket/receipt-row';
import { Button } from '@/components/shared/ui/button';
import { Icon } from '@/components/shared/ui/icon';
import { useCartSummary } from '@/hooks/use-cart-summary';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ThemedView } from '@/components/shared/ui/themed-view';
import { formatPrice } from '@/components/shared/catalog/catalog-products';
import { ControlSize, Gutter, MaxContentWidth, Spacing, Type } from '@/constants/theme';
import type { ProductDetail, ProductVariant } from '@/services/product-detail';
import { useApi } from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { ProductAlert } from './product-alert';
import { ProductGallery } from './product-gallery';
import { addToCartError, addToCartLabel, availability, descriptionText, productImages, promotion, variantForValue, variantLabel, type AddToCartStatus } from './product-logic';
import { ProductAccessories, ProductReviews, ProductSection } from './product-sections';
import { useProduct } from './use-product';

// Adds one unit of the selected variant, as a guest or with the account. Lives in
// the fixed footer, so it is always on screen; keyed by the variant at the call
// site, so choosing another one resets the message. On a phone the result is a
// native dialog; on the web (Alert does nothing there, and the E2E tests run on
// it) it stays an inline message under the button.
function AddToCart({ title, label, variant }: { title: string; label: string; variant: ProductVariant }) {
  const api = useApi();
  const { user } = useAuth();
  const [status, setStatus] = useState<AddToCartStatus>('idle');
  const [error, setError] = useState('');
  const inline = Platform.OS === 'web';

  async function add() {
    setStatus('sending');
    setError('');
    try {
      await api.post('/api/cart/items', { variantId: variant.id, quantity: 1 }, { auth: Boolean(user) });
      setStatus('added');
      if (!inline) Alert.alert('Ajouté au panier', `${title} (${label}) a été ajouté à votre panier.`, [
        { text: 'Continuer mes achats', style: 'cancel' },
        { text: 'Voir mon panier', onPress: () => router.push('/cart') },
      ]);
    } catch (cause) {
      setStatus('idle');
      if (inline) setError(addToCartError(cause));
      else Alert.alert('Ajout impossible', addToCartError(cause), [{ text: 'OK' }]);
    }
  }

  return <View style={styles.addGroup}>
    {inline && status === 'added' && <ThemedText accessibilityLiveRegion="polite" testID="add-to-cart-feedback" style={Type.small} themeColor="ok">Ajouté au panier.</ThemedText>}
    {!!error && <ThemedText accessibilityRole="alert" style={Type.small} themeColor="danger">{error}</ThemedText>}
    <Button label={addToCartLabel(variant, status)} accessibilityLabel={`Ajouter ${title} au panier`} disabled={!variant.available} busy={status === 'sending'}
      trailing={variant.available ? formatPrice(variant.priceInclTax) : undefined} onPress={() => void add()} />
  </View>;
}

/** The variant shown first: the first one on sale, else the first one. */
function defaultVariant(product: ProductDetail) {
  return product.variants.find(v => v.available) ?? product.variants[0];
}

function ProductContent({ product, variant, onSelect }: {
  product: ProductDetail;
  variant: ProductVariant | undefined;
  onSelect: (variantId: number) => void;
}) {
  const theme = useTheme();
  const description = descriptionText(product.description);
  const reduced = variant && promotion(variant);
  return <>
    <ProductGallery key={variant?.id ?? 'empty'} images={productImages(variant)} title={product.title} />
    <View style={styles.body}>
      <View style={styles.titleBlock}>
        <ThemedText style={Type.label} themeColor="textMuted">{product.brand.name} · {product.category.name}</ThemedText>
        <ThemedText testID="product-title" accessibilityRole="header" style={styles.title}>{product.title}</ThemedText>
      </View>
      {variant && <>
        <View accessibilityLiveRegion="polite">
          <Receipt torn="both" style={styles.receipt}>
            {reduced ? <>
              <ReceiptRow label="Prix" value={formatPrice(variant.regularPriceInclTax!)} struck accessibilityLabel={`Ancien prix : ${formatPrice(variant.regularPriceInclTax!)} TTC`} />
              <ReceiptRow label="Remise" value={`−${formatPrice(variant.regularPriceInclTax! - variant.priceInclTax)}`} tone="sale" />
            </> : null}
            {variant.ecoTaxInclTax !== null && <ReceiptRow small label="dont éco-participation" value={formatPrice(variant.ecoTaxInclTax)} tone="muted" />}
            <ReceiptRow label="Total TTC" value={formatPrice(variant.priceInclTax)} valueTestID="product-price" total={Boolean(reduced) || variant.ecoTaxInclTax !== null} />
          </Receipt>
          <View style={styles.stock}>
            <View style={[styles.dot, { backgroundColor: variant.available ? theme.ok : theme.danger }]} />
            <ThemedText testID="product-availability" style={[Type.small, { color: variant.available ? theme.ok : theme.danger }]}>{availability(variant)}</ThemedText>
            <ThemedText style={[Type.mono, styles.sku]} themeColor="textMuted">Réf. {variant.sku}</ThemedText>
          </View>
        </View>
        {product.attributes.map((attribute, index) => <View key={attribute.name} style={styles.group}>
          <ThemedText style={Type.small} themeColor="textMuted">{attribute.name} : <ThemedText style={[Type.small, styles.strong]}>{variant.values[attribute.name]}</ThemedText></ThemedText>
          <View style={styles.options}>{attribute.values.map(value => {
            const candidate = variantForValue(product, variant, index, value);
            return <Choice key={value} label={value} accessibilityLabel={`${attribute.name} : ${value}`} selected={variant.values[attribute.name] === value}
              disabled={!candidate} onPress={() => candidate && onSelect(candidate.id)} />;
          })}</View>
        </View>)}
        {product.attributes.length > 1 && <ThemedText style={Type.caption} themeColor="textMuted">Les choix suivants s’adaptent aux combinaisons proposées.</ThemedText>}
        {product.attributes.length === 0 && product.variants.length > 1 && <View style={styles.options}>
          {product.variants.map(v => <Choice key={v.id} label={v.sku} selected={v.id === variant.id} onPress={() => onSelect(v.id)} />)}
        </View>}
        <ProductAlert key={variant.id} product={product} variant={variant} />
      </>}
      {!variant && <ThemedText>Aucune variante disponible.</ThemedText>}
      <ProductSection title="Description"><ThemedText style={[Type.body, { color: theme.textSecondary }]}>{description || 'Aucune description disponible.'}</ThemedText></ProductSection>
      <ProductSection title="Caractéristiques techniques">
        {product.specifications.length ? product.specifications.map((spec, index) => <View key={`${spec.key}-${index}`} style={styles.specification} accessible accessibilityLabel={`${spec.key} : ${spec.value}`}>
          <ThemedText style={Type.small} themeColor="textSecondary">{spec.key}</ThemedText>
          <Leader />
          <ThemedText style={[Type.mono, styles.specValue]}>{spec.value}</ThemedText>
        </View>) : <ThemedText themeColor="textMuted">Aucune caractéristique renseignée.</ThemedText>}
      </ProductSection>
      <ProductReviews key={product.slug} slug={product.slug} />
      <ProductAccessories accessories={product.accessories ?? []} />
    </View>
  </>;
}

export function ProductPage({ slug, initialVariantId }: { slug: string; initialVariantId?: number }) {
  const { data, loading, error, notFound, retry } = useProduct(slug);
  const theme = useTheme();
  // La variante choisie vit ici : la fiche l'affiche, la barre du bas l'ajoute au panier. Un id qui
  // n'est pas celui de ce produit (produit change, ou rien choisi) retombe sur la variante par defaut.
  // Ouverte depuis une alerte ou une notification, la fiche part de la variante suivie (?variant=).
  const [selectedId, setSelectedId] = useState<number | undefined>(initialVariantId);
  const variant = data ? data.variants.find(v => v.id === selectedId) ?? defaultVariant(data) : undefined;
  const cart = useCartSummary();
  return <ThemedView style={styles.root}><SafeAreaView style={styles.root}>
    <AppHeader back backLabel="Retour au catalogue" onBack={() => router.canGoBack() ? router.back() : router.replace('/catalog')} cartCount={cart.count} />
    <ScrollView contentContainerStyle={styles.content}>
      {loading && <View accessibilityLiveRegion="polite" style={[styles.group, styles.padded]}><ActivityIndicator color={theme.accent} /><ThemedText themeColor="textSecondary">Chargement du produit…</ThemedText></View>}
      {notFound ? <ThemedText accessibilityRole="header" style={[Type.heading, styles.padded]}>Produit introuvable</ThemedText> : error ? <ThemedText accessibilityRole="alert" style={styles.padded}>{error}</ThemedText> : null}
      {(error || notFound) && !!slug && <View style={styles.padded}><Choice label="Réessayer" onPress={retry} /></View>}
      {data && <ProductContent key={data.id} product={data} variant={variant} onSelect={setSelectedId} />}
    </ScrollView>
    <View testID="product-footer" style={[styles.footer, { borderColor: theme.border, backgroundColor: theme.background }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Voir mon panier" onPress={() => router.push('/cart')}
        style={({ pressed }) => [styles.cartButton, { borderColor: theme.borderStrong, opacity: pressed ? 0.7 : 1 }]}>
        <Icon name="bag" color={theme.text} />
      </Pressable>
      {data && variant && <AddToCart key={variant.id} title={data.title} label={variantLabel(data, variant)} variant={variant} />}
    </View>
  </SafeAreaView></ThemedView>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingBottom: Spacing.five, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' },
  padded: { paddingHorizontal: Gutter },
  body: { paddingHorizontal: Gutter, gap: Spacing.four, paddingTop: Spacing.three },
  titleBlock: { gap: 4 },
  title: { fontSize: 26, lineHeight: 30, fontWeight: '600', letterSpacing: -0.9 },
  receipt: { marginHorizontal: -4 },
  stock: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  sku: { marginLeft: 'auto', fontSize: 11 },
  strong: { color: '#141414', fontWeight: '600' },
  group: { gap: Spacing.two },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  specification: { flexDirection: 'row', alignItems: 'flex-end', paddingVertical: 4 },
  specValue: { flexShrink: 1, textAlign: 'right' },
  // « Voir mon panier » en icône à gauche ; « Ajouter au panier » en principal, avec le prix.
  footer: { borderTopWidth: 1, paddingHorizontal: Gutter, paddingVertical: Spacing.small, gap: Spacing.small, flexDirection: 'row', alignItems: 'flex-end' },
  cartButton: { width: ControlSize.primary, height: ControlSize.primary, borderRadius: ControlSize.primary / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  addGroup: { flex: 1, gap: Spacing.one },
});
