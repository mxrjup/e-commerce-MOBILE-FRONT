import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Choice } from '@/components/shared/forms/choice';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ThemedView } from '@/components/shared/ui/themed-view';
import { formatPrice } from '@/components/pages/cart/cart-logic';
import { ControlSize, LoginTypography, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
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
  const theme = useTheme();
  const [status, setStatus] = useState<AddToCartStatus>('idle');
  const [error, setError] = useState('');
  const disabled = !variant.available || status === 'sending';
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
    {inline && status === 'added' && <ThemedText accessibilityLiveRegion="polite" testID="add-to-cart-feedback">Ajouté au panier.</ThemedText>}
    {!!error && <ThemedText accessibilityRole="alert">{error}</ThemedText>}
    <Pressable accessibilityRole="button" accessibilityLabel={`Ajouter ${title} au panier`} accessibilityState={{ disabled, busy: status === 'sending' }}
      disabled={disabled} onPress={() => void add()}
      style={({ pressed }) => [styles.addButton, { backgroundColor: theme.accent, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }]}>
      <ThemedText style={[LoginTypography.button, { color: theme.onAccent }]}>{addToCartLabel(variant, status)}</ThemedText>
    </Pressable>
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
  const description = descriptionText(product.description);
  return <>
    <ThemedText themeColor="textSecondary">{product.brand.name} · {product.category.name}</ThemedText>
    <ThemedText testID="product-title" accessibilityRole="header" style={styles.title}>{product.title}</ThemedText>
    <ProductGallery key={variant?.id ?? 'empty'} images={productImages(variant)} title={product.title} />
    {variant && <>
      <View accessibilityLiveRegion="polite" style={styles.group}>
        <ThemedText testID="product-price" style={styles.price}>{formatPrice(variant.priceInclTax)} TTC</ThemedText>
        {promotion(variant) && <ThemedText accessibilityLabel={`Ancien prix : ${formatPrice(variant.regularPriceInclTax!)} TTC`} style={styles.oldPrice}>{formatPrice(variant.regularPriceInclTax!)} TTC</ThemedText>}
        {variant.ecoTaxInclTax !== null && <ThemedText themeColor="textSecondary">Dont {formatPrice(variant.ecoTaxInclTax)} d’éco-participation</ThemedText>}
        <ThemedText testID="product-availability">{availability(variant)}</ThemedText>
        <ThemedText themeColor="textSecondary">Référence : {variant.sku}</ThemedText>
      </View>
      <ProductAlert key={variant.id} product={product} variant={variant} />
      {product.attributes.map((attribute, index) => <View key={attribute.name} style={styles.group}>
        <ThemedText style={LoginTypography.button}>{attribute.name} : {variant.values[attribute.name]}</ThemedText>
        <View style={styles.options}>{attribute.values.map(value => {
          const candidate = variantForValue(product, variant, index, value);
          return <Choice key={value} label={value} accessibilityLabel={`${attribute.name} : ${value}`} selected={variant.values[attribute.name] === value}
            disabled={!candidate} onPress={() => candidate && onSelect(candidate.id)} />;
        })}</View>
      </View>)}
      {product.attributes.length > 1 && <ThemedText themeColor="textSecondary">Les choix suivants s’adaptent aux combinaisons proposées.</ThemedText>}
      {product.attributes.length === 0 && product.variants.length > 1 && <View style={styles.options}>
        {product.variants.map(v => <Choice key={v.id} label={v.sku} selected={v.id === variant.id} onPress={() => onSelect(v.id)} />)}
      </View>}
    </>}
    {!variant && <ThemedText>Aucune variante disponible.</ThemedText>}
    <ProductSection title="Description"><ThemedText style={LoginTypography.body}>{description || 'Aucune description disponible.'}</ThemedText></ProductSection>
    <ProductSection title="Caractéristiques techniques">
      {product.specifications.length ? product.specifications.map((spec, index) => <View key={`${spec.key}-${index}`} style={styles.specification}>
        <ThemedText style={LoginTypography.button}>{spec.key}</ThemedText><ThemedText style={LoginTypography.body}>{spec.value}</ThemedText>
      </View>) : <ThemedText>Aucune caractéristique renseignée.</ThemedText>}
    </ProductSection>
    <ProductReviews key={product.slug} slug={product.slug} />
    <ProductAccessories accessories={product.accessories ?? []} />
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
  return <ThemedView style={styles.root}><SafeAreaView style={styles.root}>
    <ScrollView contentContainerStyle={styles.content}>
      <Choice label="Retour au catalogue" onPress={() => router.replace('/catalog')} />
      {loading && <View accessibilityLiveRegion="polite" style={styles.group}><ActivityIndicator color={theme.accent} /><ThemedText>Chargement du produit…</ThemedText></View>}
      {notFound ? <ThemedText accessibilityRole="header" style={LoginTypography.lead}>Produit introuvable</ThemedText> : error ? <ThemedText accessibilityRole="alert">{error}</ThemedText> : null}
      {(error || notFound) && !!slug && <Choice label="Réessayer" onPress={retry} />}
      {data && <ProductContent key={data.id} product={data} variant={variant} onSelect={setSelectedId} />}
    </ScrollView>
    <View testID="product-footer" style={[styles.footer, { borderColor: theme.border }]}>
      {data && variant && <AddToCart key={variant.id} title={data.title} label={variantLabel(data, variant)} variant={variant} />}
      <Choice label="Voir mon panier" onPress={() => router.push('/cart')} />
    </View>
  </SafeAreaView></ThemedView>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.four, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' },
  title: { ...LoginTypography.title, fontSize: 28, lineHeight: 34 },
  price: { ...LoginTypography.title, fontSize: 26, lineHeight: 32 },
  oldPrice: { textDecorationLine: 'line-through' },
  group: { gap: Spacing.two },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  specification: { gap: Spacing.one },
  // « Ajouter au panier » en principal, a gauche ; « Voir mon panier » a cote, en secondaire.
  footer: { borderTopWidth: 1, padding: Spacing.small, gap: Spacing.small, flexDirection: 'row', alignItems: 'flex-end' },
  addGroup: { flex: 1, gap: Spacing.one },
  addButton: { minHeight: ControlSize.primary, borderRadius: Radius.control, paddingHorizontal: Spacing.four, alignItems: 'center', justifyContent: 'center' },
});
