import type { ProductDetail, ProductVariant } from '@/services/product-detail';

export function productSlug(param: string | string[] | undefined): string {
  return typeof param === 'string' ? param : '';
}

// Hierarchical selection: preserve earlier attributes, reset later ones to an
// existing variant. This also makes disconnected combinations reachable.
export function variantForValue(product: ProductDetail, selected: ProductVariant, index: number, value: string) {
  const attribute = product.attributes[index];
  if (!attribute) return undefined;
  const candidates = product.variants.filter(variant => variant.values[attribute.name] === value
    && product.attributes.slice(0, index).every(previous => variant.values[previous.name] === selected.values[previous.name]));
  return candidates.find(v => product.attributes.slice(index + 1).every(a => v.values[a.name] === selected.values[a.name]))
    ?? candidates.find(v => v.available) ?? candidates[0];
}

export function availability(variant?: ProductVariant) {
  return !variant?.available ? 'Indisponible' : variant.lowStock ? 'Stock faible' : 'Disponible';
}

export type AddToCartStatus = 'idle' | 'sending' | 'added';

/** « Noir, AZERTY »: the values of the variant in the order of the attributes, or its SKU when it has none. */
export function variantLabel(product: Pick<ProductDetail, 'attributes'>, variant: ProductVariant) {
  return product.attributes.map(attribute => variant.values[attribute.name]).filter(Boolean).join(', ') || variant.sku;
}

// The button names its own state: an unavailable variant cannot be added, and
// a second tap during the request would add the article twice.
export function addToCartLabel(variant: ProductVariant | undefined, status: AddToCartStatus) {
  if (!variant?.available) return 'Indisponible';
  return status === 'sending' ? 'Ajout en cours…' : 'Ajouter au panier';
}

// Read from the shape of ApiError (code, status) rather than instanceof: this
// file stays free of runtime imports, so the logic tests load it directly.
export function addToCartError(cause: unknown) {
  const { code, status } = (cause ?? {}) as { code?: string; status?: number };
  if (code === 'network_error') return 'Impossible de joindre le serveur. Vérifiez votre connexion Internet.';
  if (status === 409) return 'Stock insuffisant pour ajouter cet article.';
  if (status === 404) return 'Cet article n’est plus disponible.';
  return 'Impossible d’ajouter cet article au panier pour le moment.';
}

export function promotion(variant: ProductVariant) {
  return variant.regularPriceInclTax !== null && variant.regularPriceInclTax > variant.priceInclTax;
}

export function productImages(variant?: ProductVariant) {
  return [...new Set(variant?.images.filter(url => {
    try { return ['https:', 'http:'].includes(new URL(url).protocol); } catch { return false; }
  }) ?? [])];
}

// Render plain native Text, never HTML/WebView. Even malformed markup and decoded
// entities remain inert text; no scripts, links or external embeds are executed.
export function descriptionText(html: string | null) {
  const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', agrave: 'à', ecirc: 'ê', ccedil: 'ç', ugrave: 'ù', euro: '€' };
  return (html ?? '')
    .replace(/<(script|style|iframe|object)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, '')
    .replace(/<!--[^]*?(?:-->|$)/g, '')
    .replace(/<\s*br\b[^>]*>|<\/\s*(p|div|li|h[1-6]|tr)\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
      if (!entity.startsWith('#')) return entities[entity.toLowerCase()] ?? match;
      const code = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
      return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : '';
    }).replace(/[ \t]+/g, ' ').replace(/\n\s*\n\s*\n/g, '\n\n').trim();
}

export const unavailableAccessories = 'Les accessoires associés ne sont pas encore disponibles.';

export function clampZoom(scale: number) { return Math.min(4, Math.max(1, scale)); }
