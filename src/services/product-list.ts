export type ProductFilters = { category?: string; brand?: string; universe?: string };
export const catalogFilterKeys = { categories: 'category', brands: 'brand', universes: 'universe' } as const;
export type ProductCard = {
  id: number; slug: string; title: string;
  brand: { name: string; slug: string }; category: { name: string; slug: string };
  priceInclTax: number; regularPriceInclTax: number | null;
  imageUrl: string | null; available: boolean; variantCount: number;
  /** Absents d'une API plus ancienne ; null et 0 sans avis. */
  averageRating?: number | null; reviewCount?: number;
};
export type ProductPageResponse = { content: ProductCard[]; page: number; size: number; totalElements: number; totalPages: number };

export function productListPath(filters: ProductFilters = {}, page = 0, size = 12) {
  if (!Number.isSafeInteger(page) || page < 0) throw new Error('Page invalide.');
  if (!Number.isSafeInteger(size) || size < 1 || size > 50) throw new Error('Taille de page invalide.');
  const query = new URLSearchParams({ page: String(page), size: String(size) });
  for (const key of Object.values(catalogFilterKeys)) {
    if (filters[key]?.trim()) query.set(key, filters[key]!);
  }
  return `/api/catalog/products?${query.toString()}`;
}

const integer = (v: unknown, min: number) => Number.isSafeInteger(v) && Number(v) >= min;
const money = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const reference = (v: ProductCard['brand']) => !!v && typeof v.name === 'string' && typeof v.slug === 'string';

/** A catalog card as the API sends it: in the product list, and as an accessory of a product. */
export function isProductCard(value: unknown): value is ProductCard {
  const p = value as ProductCard;
  return !!p && typeof p === 'object' && integer(p.id, 1) && typeof p.slug === 'string' && !!p.slug.trim()
    && typeof p.title === 'string' && !!p.title.trim() && reference(p.brand) && reference(p.category)
    && money(p.priceInclTax) && (p.regularPriceInclTax === null || money(p.regularPriceInclTax))
    && (p.imageUrl === null || typeof p.imageUrl === 'string') && typeof p.available === 'boolean' && integer(p.variantCount, 1)
    && (p.averageRating === undefined || p.averageRating === null || (typeof p.averageRating === 'number' && p.averageRating >= 1 && p.averageRating <= 5))
    && (p.reviewCount === undefined || integer(p.reviewCount, 0));
}

const ratingFormat = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** « ★ 4,3 (4 avis) » pour une carte notée, null sans avis. */
export function cardRating(card: Pick<ProductCard, 'averageRating' | 'reviewCount'>) {
  if (!card.reviewCount || card.averageRating === null || card.averageRating === undefined) return null;
  const rating = ratingFormat.format(card.averageRating);
  return {
    text: `★ ${rating} (${card.reviewCount} avis)`,
    label: `Noté ${rating} sur 5, ${card.reviewCount} avis`,
  };
}

export function parseProductList(value: unknown): ProductPageResponse {
  const invalid = () => { throw new Error('Liste de produits invalide.'); };
  if (!value || typeof value !== 'object') return invalid();
  const page = value as ProductPageResponse;
  if (!integer(page.page, 0) || !integer(page.size, 1) || page.size > 50 || !integer(page.totalElements, 0)
    || !integer(page.totalPages, 0) || page.totalPages !== Math.ceil(page.totalElements / page.size)
    || !Array.isArray(page.content) || page.content.length > page.size || page.content.length > page.totalElements
    || page.content.some(p => !isProductCard(p))
    || new Set(page.content.map(p => p.id)).size !== page.content.length) return invalid();
  return page;
}
