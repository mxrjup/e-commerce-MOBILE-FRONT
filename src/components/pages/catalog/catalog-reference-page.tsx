import { router } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CatalogProducts } from '@/components/shared/catalog/catalog-products';
import { AppHeader } from '@/components/shared/navigation/app-header';
import { MiniCartReceipt } from '@/components/shared/ticket/mini-cart-receipt';
import { Chip } from '@/components/shared/ui/chip';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ThemedView } from '@/components/shared/ui/themed-view';
import { Gutter, Spacing, Type } from '@/constants/theme';
import { useCartSummary } from '@/hooks/use-cart-summary';
import { useCatalog } from '@/hooks/use-catalog';
import { useShippingSettings } from '@/hooks/use-shipping-settings';
import { useTheme } from '@/hooks/use-theme';
import { catalogLabels, flattenCategories, isCatalogKind } from '@/services/catalog-api';
import { catalogFilterKeys } from '@/services/product-list';

const kindLabel = { categories: 'Catégorie', brands: 'Marque', universes: 'Univers' } as const;

/** A shelf (category, brand or universe): its name, its sub-categories as chips, then its products in the catalog grid. */
export function CatalogReferencePage({ kind, slug }: { kind: string; slug: string }) {
  const valid = isCatalogKind(kind) && !!slug && slug !== '.' && slug !== '..';
  const resource = isCatalogKind(kind) ? kind : 'categories';
  const detail = useCatalog(resource, slug, valid);
  const tree = useCatalog('categories', undefined, valid && resource === 'categories');
  const item = detail.data[0];
  const children = item ? flattenCategories(tree.data).find(node => node.item.id === item.id)?.item.children ?? [] : [];
  const theme = useTheme();
  const cart = useCartSummary();
  const settings = useShippingSettings();

  return <ThemedView style={styles.root}><SafeAreaView edges={['top']} style={styles.root}>
    <AppHeader back backLabel="Retour à la page précédente" onBack={() => router.canGoBack() ? router.back() : router.navigate('/catalog')} cartCount={cart.count} />
    <ScrollView contentContainerStyle={[styles.content, cart.count > 0 && styles.withReceipt]}>
      {!valid ? <ThemedText accessibilityRole="alert" style={[Type.heading, styles.gutter]}>Rubrique introuvable.</ThemedText>
        : detail.loading ? <View style={[styles.state, styles.gutter]}><ActivityIndicator color={theme.accent} /><ThemedText accessibilityLiveRegion="polite" themeColor="textSecondary">Chargement de la rubrique…</ThemedText></View>
          : detail.error ? <ThemedText accessibilityRole="alert" style={styles.gutter} themeColor="danger">{detail.error}</ThemedText>
            : item && <>
              <View style={[styles.head, styles.gutter]}>
                <ThemedText style={Type.label} themeColor="textMuted">{kindLabel[resource] ?? catalogLabels[resource]}</ThemedText>
                <ThemedText accessibilityRole="header" style={Type.title}>{item.name}</ThemedText>
                {!!item.description && <ThemedText style={Type.body} themeColor="textSecondary">{item.description}</ThemedText>}
              </View>
              {resource === 'categories' && children.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {children.map(child => <Chip key={child.id} label={child.name}
                  onPress={() => router.push({ pathname: '/catalog/[kind]/[slug]', params: { kind: 'categories', slug: child.slug } })} />)}
              </ScrollView>}
              {resource === 'categories' && tree.error ? <ThemedText accessibilityRole="alert" style={[Type.small, styles.gutter]} themeColor="danger">Sous-catégories : {tree.error}</ThemedText> : null}
              <CatalogProducts key={`${resource}:${slug}`} filters={{ [catalogFilterKeys[resource]]: slug }} title="Articles" />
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
  head: { gap: 4 },
  state: { gap: Spacing.two },
  chips: { gap: 8, paddingHorizontal: Gutter },
});
