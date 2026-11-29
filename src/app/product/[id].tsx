import { ProductPage } from '@/components/pages/product/product-page';
import { productSlug, variantParam } from '@/components/pages/product/product-logic';
import { useLocalSearchParams } from 'expo-router';

export default function ProductScreen() {
  const { id, variant } = useLocalSearchParams<{ id?: string | string[]; variant?: string | string[] }>();
  const slug = productSlug(id);
  const variantId = variantParam(variant);
  // Another variant of the same product is another page start.
  return <ProductPage key={`${slug}:${variantId ?? ''}`} slug={slug} initialVariantId={variantId} />;
}
