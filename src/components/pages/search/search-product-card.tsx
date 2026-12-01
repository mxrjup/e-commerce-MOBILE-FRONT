import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { formatPrice, ProductImage } from '@/components/shared/catalog/catalog-products';
import { Leader } from '@/components/shared/ticket/leader';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { Gutter, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { ProductCardResponse } from '@/services/product-search-api';

/** A search result: a row with its photo, name and till-line price. */
export function SearchProductCard({ product }: { product: ProductCardResponse }) {
  const theme = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={`Voir ${product.title}`}
    onPress={() => router.push({ pathname: '/product/[id]', params: { id: product.slug } })}
    style={({ pressed }) => [styles.row, { borderBottomColor: theme.border, opacity: pressed ? 0.6 : 1 }]}>
    <ProductImage uri={product.imageUrl} style={styles.image} compact />
    <View style={styles.text}>
      <ThemedText style={styles.name} numberOfLines={2}>{product.title}</ThemedText>
      <View style={styles.price}>
        <ThemedText style={Type.small} themeColor="textMuted">{product.variantCount > 1 ? 'dès' : product.brand.name}</ThemedText>
        <Leader />
        <ThemedText style={Type.money}>{formatPrice(product.priceInclTax)}</ThemedText>
      </View>
      {!product.available && <ThemedText style={Type.caption} themeColor="danger">Indisponible</ThemedText>}
    </View>
  </Pressable>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 14, alignItems: 'center', paddingHorizontal: Gutter, paddingVertical: 12, borderBottomWidth: 1 },
  image: { width: 60, height: 60 },
  text: { flex: 1, gap: 4 },
  name: { fontSize: 15, lineHeight: 19, fontWeight: '500' },
  price: { flexDirection: 'row', alignItems: 'flex-end' },
});
