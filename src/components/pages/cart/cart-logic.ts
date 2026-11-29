export type CartLine = {
  id: number;
  variantId: number;
  name: string;
  quantity: number;
  unitPriceExclTax: number;
  vatRate: number;
  available: boolean;
  imageUrl: string | null;
};

export type ApiCartItem = {
  id?: number;
  variantId?: number;
  quantity?: number;
  productName?: string | null;
  unitPriceExclTax?: number | string | null;
  vatRate?: number | string | null;
  available?: boolean;
  imageUrl?: string | null;
};

// The accessories of the cart's products (chosen in the back-office), without
// those already in the cart, 8 at most; [] for an empty cart.
export type ApiSuggestedAccessory = {
  variantId?: number;
  productName?: string | null;
  unitPriceExclTax?: number | string | null;
  vatRate?: number | string | null;
  available?: boolean;
  imageUrl?: string | null;
};

export type ApiCart = {
  items?: ApiCartItem[];
  suggestedAccessories?: ApiSuggestedAccessory[];
};

export type SuggestedAccessory = {
  variantId: number;
  name: string;
  priceInclTax: number;
  available: boolean;
  imageUrl: string | null;
};

export function normalizeCartItem(item: ApiCartItem): CartLine {
  const quantity = Number(item.quantity ?? 1);
  const unitPriceExclTax = Number(item.unitPriceExclTax ?? 0);
  const vatRate = Number(item.vatRate ?? 0);

  return {
    id: Number(item.id ?? 0),
    variantId: Number(item.variantId ?? item.id ?? 0),
    name: item.productName ?? 'Article',
    quantity: Number.isFinite(quantity) ? quantity : 1,
    unitPriceExclTax: Number.isFinite(unitPriceExclTax) ? unitPriceExclTax : 0,
    vatRate: Number.isFinite(vatRate) ? vatRate : 0,
    available: item.available ?? true,
    imageUrl: item.imageUrl ?? null,
  };
}

// The server returns the lines in no particular order, and a quantity change
// can move them. Line ids grow with each addition: sorting by id keeps the
// order in which the articles were added, whatever the server sends.
export function cartLines(items: ApiCartItem[] | undefined): CartLine[] {
  return (items ?? []).map(normalizeCartItem).sort((a, b) => a.id - b.id);
}

// Every cart response carries its suggestions: the list follows the cart. The
// price is the one a line of one unit would show, with the same rounding.
export function suggestedAccessories(cart: ApiCart | null | undefined): SuggestedAccessory[] {
  return (cart?.suggestedAccessories ?? []).flatMap((item) => {
    const line = normalizeCartItem({ ...item, id: item.variantId, quantity: 1 });
    return line.variantId > 0 ? [{ variantId: line.variantId, name: line.name, priceInclTax: getLineTotalInclTax(line), available: line.available, imageUrl: line.imageUrl }] : [];
  });
}

export function getUnitPriceInclTax(item: CartLine): number {
  return item.unitPriceExclTax * (1 + item.vatRate / 100);
}

export function getLineTotalInclTax(item: CartLine): number {
  return Math.round((getUnitPriceInclTax(item) * item.quantity + Number.EPSILON) * 100) / 100;
}

export function calculateCartTotals(items: CartLine[]) {
  const subtotal = Math.round(items.reduce((sum, item) => sum + getLineTotalInclTax(item), 0) * 100) / 100;
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  return { subtotal, totalItems };
}

export function formatPrice(value: number) {
  return `${value.toFixed(2).replace('.', ',')} €`;
}
