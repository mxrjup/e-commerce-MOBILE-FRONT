import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CatalogFilters } from '@/components/pages/catalog/catalog-filters';
import { CatalogNavigation } from '@/components/shared/catalog/catalog-navigation';
import { CatalogProducts } from '@/components/shared/catalog/catalog-products';
import { AppHeader } from '@/components/shared/navigation/app-header';
import { MiniCartReceipt } from '@/components/shared/ticket/mini-cart-receipt';
import { Accordion } from '@/components/shared/ui/accordion';
import { Chip } from '@/components/shared/ui/chip';
import { Icon } from '@/components/shared/ui/icon';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ThemedView } from '@/components/shared/ui/themed-view';
import { ControlSize, Gutter, Spacing, Type } from '@/constants/theme';
import { useCartSummary } from '@/hooks/use-cart-summary';
import { useCatalog } from '@/hooks/use-catalog';
import { useShippingSettings } from '@/hooks/use-shipping-settings';
import { useTheme } from '@/hooks/use-theme';
import { flattenCategories } from '@/services/catalog-api';
import type { ProductFilters } from '@/services/product-list';

export function CatalogPage() {
  const theme = useTheme();
  const [filters, setFilters] = useState<ProductFilters>({});
  const cart = useCartSummary();
  const settings = useShippingSettings();
  const categories = useCatalog('categories');
  // The leaves of the category tree are the shelves people look for (Casques, Claviers…).
  const shelves = useMemo(() => flattenCategories(categories.data).filter(({ item }) => !item.children?.length).map(({ item }) => item), [categories.data]);
  const shelf = shelves.find(item => item.slug === filters.category);
  const extra = [filters.brand, filters.universe].filter(Boolean).length;

  return <ThemedView style={styles.root}><SafeAreaView edges={['top']} style={styles.root}>
    <AppHeader cartCount={cart.count} />
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, cart.count > 0 && styles.withReceipt]}>
      <ThemedText accessibilityRole="header" style={[Type.title, styles.gutter]}>Catalogue</ThemedText>
      <Pressable accessibilityRole="button" accessibilityLabel="Rechercher des produits" onPress={() => router.navigate('/search')}
        style={({ pressed }) => [styles.search, { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.75 : 1 }]}>
        <Icon name="search" size={20} color={theme.textMuted} />
        <ThemedText style={Type.body} themeColor="textMuted">Rechercher un produit, une marque</ThemedText>
      </Pressable>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label="Tout" selected={!filters.category} onPress={() => setFilters({ ...filters, category: undefined })} />
        {shelves.map(item => <Chip key={item.id} label={item.name} selected={filters.category === item.slug}
          onPress={() => setFilters({ ...filters, category: filters.category === item.slug ? undefined : item.slug })} />)}
      </ScrollView>
      <View style={styles.gutter}>
        <Accordion title="Filtres" count={extra + (filters.category && !shelf ? 1 : 0)} summary="Marque, univers, catégorie">
          <CatalogFilters selected={filters} onChange={setFilters} />
        </Accordion>
        <CatalogNavigation />
      </View>
      <CatalogProducts filters={filters} title={shelf?.name} />
    </ScrollView>
    <MiniCartReceipt count={cart.count} total={cart.total} settings={settings} />
  </SafeAreaView></ThemedView>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { gap: Spacing.small, paddingBottom: Spacing.five },
  withReceipt: { paddingBottom: 130 },
  gutter: { paddingHorizontal: Gutter },
  search: { marginHorizontal: Gutter, minHeight: ControlSize.input, borderRadius: 25, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  chips: { gap: 8, paddingHorizontal: Gutter, paddingVertical: 4 },
});
