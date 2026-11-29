import { ApiError, getApiErrorMessage } from './api-client.ts';
import { mapAddressListResponse, type Address } from './user-profile-api.ts';

export type OrderStatusKey = 'NEW' | 'IN_PREPARATION' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

export type OrderTrackingStep = {
  key: OrderStatusKey;
  label: string;
  /** Only the first step has a real date (the order date): the back keeps no status history. */
  date: string | null;
  state: 'complete' | 'current' | 'upcoming';
};

export type ApiOrderHistoryItem = {
  id: number;
  orderNumber: string;
  status: string | null;
  deliveryMode: string | null;
  totalInclTax: number | string | null;
  itemCount: number;
  createdAt: string | null;
  /** The hosted Stripe invoice, null while the order has none. */
  invoiceUrl?: string | null;
};

export type ApiOrderDetailItem = {
  id: number;
  variantId: number;
  designation: string;
  unitPriceExclTax: number | string | null;
  vatRate: number | string | null;
  quantity: number;
  subTotalExclTax: number | string | null;
  subTotalInclTax: number | string | null;
};

/** The delivery address copied into the order at checkout: it no longer follows the address book. */
export type ApiShippingAddress = {
  recipient: string | null;
  street: string | null;
  complement: string | null;
  zipCode: string;
  city: string;
  country: string;
};

export type ApiOrderDetail = {
  id: number;
  orderNumber: string;
  status: string | null;
  deliveryMode: string | null;
  totalExclTax: number | string | null;
  totalInclTax: number | string | null;
  createdAt: string | null;
  invoiceUrl: string | null;
  /** A logical reference to an address of the customer's address book. */
  shippingAddressId?: number | null;
  /** Null for the orders placed before the address was frozen in the order. */
  shippingAddress?: ApiShippingAddress | null;
  carrier?: string | null;
  trackingNumber?: string | null;
  items: ApiOrderDetailItem[];
};

export type OrderItem = {
  name: string;
  quantity: number;
  price: number;
};

export type OrderHistoryEntry = {
  id: number;
  orderNumber: string;
  status: OrderStatusKey;
  deliveryMode: string;
  totalInclTax: number;
  itemCount: number;
  createdAt: string;
  /** A real invoice link (https), or null: no « Voir la facture » button then. */
  invoiceUrl: string | null;
  items: OrderItem[];
};

export type OrderDetail = OrderHistoryEntry & {
  carrier: string | null;
  trackingNumber: string | null;
  shippingAddressId: number | null;
  /** The address frozen in the order, else the one found in the address book, else ADDRESS_UNAVAILABLE. */
  shippingAddress: string;
};

export const ADDRESS_UNAVAILABLE = 'Adresse non disponible';

const STATUS_LABELS: Record<OrderStatusKey, string> = {
  // NEW : commande creee, paiement Stripe pas encore confirme (IN_PREPARATION une fois payee).
  NEW: 'En attente de paiement',
  IN_PREPARATION: 'En préparation',
  SHIPPED: 'Expédiée',
  DELIVERED: 'Livrée',
  CANCELLED: 'Annulée',
};

const TRACKING_SEQUENCE: OrderStatusKey[] = ['NEW', 'IN_PREPARATION', 'SHIPPED', 'DELIVERED'];

/**
 * The invoice link to offer, or null. Only a real https link from the API: a
 * missing invoice shows no button rather than a dead or made-up link.
 */
export function invoiceLink(url?: string | null): string | null {
  const value = url?.trim();
  return value && /^https:\/\/[^\s]+$/i.test(value) ? value : null;
}

export function normalizeOrderStatus(status?: string | null): OrderStatusKey | null {
  if (!status) return null;
  const normalized = status.toUpperCase();
  if (normalized === 'IN_PREPARATION') return 'IN_PREPARATION';
  if (normalized === 'NEW' || normalized === 'SHIPPED' || normalized === 'DELIVERED' || normalized === 'CANCELLED') {
    return normalized as OrderStatusKey;
  }
  return null;
}

export function getOrderStatusLabel(status?: string | null): string {
  const normalized = normalizeOrderStatus(status);
  return normalized ? STATUS_LABELS[normalized] : 'Statut inconnu';
}

export function formatOrderDate(createdAt: string): string {
  return new Date(createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function getTrackingTimeline(status?: string | null, createdAt?: string | null): OrderTrackingStep[] {
  const normalized = normalizeOrderStatus(status) ?? 'NEW';
  const currentIndex = TRACKING_SEQUENCE.indexOf(normalized);

  return TRACKING_SEQUENCE.map((key, index) => ({
    key,
    label: STATUS_LABELS[key],
    date: index === 0 && createdAt ? formatOrderDate(createdAt) : null,
    state: index < currentIndex ? 'complete' : index === currentIndex ? 'current' : 'upcoming',
  }));
}

export function mapOrderHistoryResponse(value: ApiOrderHistoryItem[]): OrderHistoryEntry[] {
  return value.map((order) => {
    const status = normalizeOrderStatus(order.status) ?? 'NEW';
    return {
      id: Number(order.id),
      orderNumber: order.orderNumber ?? `CMD-${order.id}`,
      status,
      deliveryMode: order.deliveryMode ? order.deliveryMode.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()) : 'Livraison standard',
      totalInclTax: Number(order.totalInclTax ?? 0),
      itemCount: Number(order.itemCount ?? 0),
      createdAt: order.createdAt ?? new Date().toISOString(),
      invoiceUrl: invoiceLink(order.invoiceUrl),
      items: [
        { name: order.orderNumber, quantity: Number(order.itemCount ?? 1), price: Number(order.totalInclTax ?? 0) },
      ],
    };
  });
}

function text(value?: string | null): string | null {
  return value?.trim() || null;
}

type AddressLines = { [K in 'recipient' | 'street' | 'complement' | 'zipCode' | 'city' | 'country']?: string | null };

export function formatAddress(address: AddressLines): string {
  const town = `${address.zipCode?.trim() ?? ''} ${address.city?.trim() ?? ''}`;
  return [address.recipient, address.street, address.complement, town, address.country]
    .map(part => part?.trim() ?? '').filter(Boolean).join(', ');
}

function frozenAddress(value: ApiOrderDetail): string {
  return value.shippingAddress ? formatAddress(value.shippingAddress) : '';
}

/** « transporteur · numéro » once shipped; « Pas encore expédiée » before; nothing when it will never move. */
export function getTrackingLabel(order: Pick<OrderDetail, 'status' | 'carrier' | 'trackingNumber'>): string | null {
  if (order.trackingNumber) return order.carrier ? `${order.carrier} · ${order.trackingNumber}` : order.trackingNumber;
  return order.status === 'NEW' || order.status === 'IN_PREPARATION' ? 'Pas encore expédiée' : null;
}

/**
 * The address frozen in the order comes first. Older orders (without it) look up
 * the address book, where the address may have been edited or deleted since.
 */
export function mapOrderDetailResponse(value: ApiOrderDetail, addresses: Address[] = []): OrderDetail {
  const shippingAddressId = value.shippingAddressId ?? null;
  const address = shippingAddressId === null ? undefined : addresses.find(item => item.id === Number(shippingAddressId));
  const shippingAddress = frozenAddress(value) || (address ? formatAddress(address) : '') || ADDRESS_UNAVAILABLE;
  const status = normalizeOrderStatus(value.status) ?? 'NEW';
  return {
    id: Number(value.id),
    orderNumber: value.orderNumber ?? `CMD-${value.id}`,
    status,
    deliveryMode: value.deliveryMode ? value.deliveryMode.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()) : 'Livraison standard',
    totalInclTax: Number(value.totalInclTax ?? 0),
    itemCount: Array.isArray(value.items) ? value.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0) : 0,
    createdAt: value.createdAt ?? new Date().toISOString(),
    invoiceUrl: invoiceLink(value.invoiceUrl),
    carrier: text(value.carrier),
    trackingNumber: text(value.trackingNumber),
    shippingAddressId,
    shippingAddress,
    items: (value.items ?? []).map((item) => ({
      name: item.designation ?? `Article ${item.id}`,
      quantity: Number(item.quantity ?? 0),
      price: Number(item.subTotalInclTax ?? item.unitPriceExclTax ?? 0),
    })),
  };
}

type OrderApi = { get<T>(path: string): Promise<T> };

// En cas d'echec, aucune commande d'exemple : la page affiche l'erreur et « Réessayer ».
export async function loadOrderHistory(api: OrderApi): Promise<{ orders: OrderHistoryEntry[]; error: string }> {
  try {
    return { orders: mapOrderHistoryResponse(await api.get<ApiOrderHistoryItem[]>('/api/orders/history')), error: '' };
  } catch (cause) {
    return { orders: [], error: getApiErrorMessage(cause) };
  }
}

// 404 : la commande n'existe pas (pas d'erreur a reessayer). Autre echec : message d'erreur.
// Un echec du carnet d'adresses ne fait pas echouer la commande : « Adresse non disponible ».
export async function loadOrderDetail(api: OrderApi, id: string): Promise<{ order: OrderDetail | null; error: string }> {
  try {
    const detail = await api.get<ApiOrderDetail>(`/api/orders/${id}`);
    // Adresse figee dans la commande : pas besoin du carnet d'adresses.
    const addresses = frozenAddress(detail) || detail.shippingAddressId == null ? [] : await api.get<unknown>('/api/v1/addresses').then(mapAddressListResponse, () => []);
    return { order: mapOrderDetailResponse(detail, addresses), error: '' };
  } catch (cause) {
    return { order: null, error: cause instanceof ApiError && cause.status === 404 ? '' : getApiErrorMessage(cause) };
  }
}
