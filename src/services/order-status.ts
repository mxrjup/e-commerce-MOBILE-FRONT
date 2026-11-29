import { ApiError, getApiErrorMessage } from './api-client.ts';

export type OrderStatusKey = 'NEW' | 'IN_PREPARATION' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

export type OrderTrackingStep = {
  key: OrderStatusKey;
  label: string;
  date: string;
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

export type ApiOrderDetail = {
  id: number;
  orderNumber: string;
  status: string | null;
  deliveryMode: string | null;
  totalExclTax: number | string | null;
  totalInclTax: number | string | null;
  createdAt: string | null;
  invoiceUrl: string | null;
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
  trackingNumber: string;
  shippingAddress: string;
  items: OrderItem[];
};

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

export function getTrackingTimeline(status?: string | null): OrderTrackingStep[] {
  const normalized = normalizeOrderStatus(status) ?? 'NEW';
  const currentIndex = TRACKING_SEQUENCE.indexOf(normalized);

  return TRACKING_SEQUENCE.map((key, index) => ({
    key,
    label: STATUS_LABELS[key],
    date: index === 0 ? 'Aujourd’hui' : index === 1 ? 'Demain' : index === 2 ? 'En cours de livraison' : 'Livraison terminée',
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
      trackingNumber: `Suivi ${order.orderNumber}`,
      shippingAddress: 'Adresse de livraison mise à jour',
      items: [
        { name: order.orderNumber, quantity: Number(order.itemCount ?? 1), price: Number(order.totalInclTax ?? 0) },
      ],
    };
  });
}

export function mapOrderDetailResponse(value: ApiOrderDetail): OrderHistoryEntry {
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
    trackingNumber: `Suivi ${value.orderNumber}`,
    shippingAddress: 'Adresse de livraison mise à jour',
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
export async function loadOrderDetail(api: OrderApi, id: string): Promise<{ order: OrderHistoryEntry | null; error: string }> {
  try {
    return { order: mapOrderDetailResponse(await api.get<ApiOrderDetail>(`/api/orders/${id}`)), error: '' };
  } catch (cause) {
    return { order: null, error: cause instanceof ApiError && cause.status === 404 ? '' : getApiErrorMessage(cause) };
  }
}
