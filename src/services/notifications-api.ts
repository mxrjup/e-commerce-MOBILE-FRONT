import { getApiErrorMessage } from './api-client.ts';

export type NotificationType = 'VARIANT_ALERT' | 'ORDER_UPDATE' | 'SYSTEM';

export type CatalogAlertType = 'PRICE_DROP' | 'BACK_IN_STOCK';

export type VariantAlertSummary = {
  id: number;
  variantId: number;
  sku: string;
  productName: string;
  alertType: string;
  currentStock: number | null;
  threshold: number | null;
  resolved: boolean;
};

export type UserNotification = {
  id: number;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  readAt: string | null;
  createdAt: string;
  variantAlert: VariantAlertSummary | null;
  /** The product the notification is about, to open its page; null otherwise or from an older server. */
  productSlug: string | null;
  /** The variant of a price-drop or back-in-stock notification, to open the page on it; null otherwise. */
  variantId: number | null;
};

export type CatalogAlert = {
  id: number;
  productId: number | null;
  variantId: number;
  alertType: CatalogAlertType;
  targetPriceExclTax: number | null;
  active: boolean;
  triggeredAt: string | null;
  createdAt: string;
  /** Display snapshot taken when the alert was created; null from an older server. */
  productName: string | null;
  productSlug: string | null;
  vatRate: number | null;
};

export type CreateCatalogAlertPayload = {
  productId?: number;
  variantId: number;
  alertType: CatalogAlertType;
  /** PRICE_DROP only; absent or null: any price drop notifies. */
  targetPriceExclTax?: number | null;
  /** A display snapshot stored with the alert: the variant designation, its product page and VAT rate (%). */
  productName?: string;
  productSlug?: string;
  vatRate?: number;
};

export type UpdateCatalogAlertPayload = {
  targetPriceExclTax?: number;
  active?: boolean;
};

type HttpClient = {
  get: <T>(path: string, options?: { signal?: AbortSignal }) => Promise<T>;
  post: <T>(path: string, body?: unknown) => Promise<T>;
  patch: <T>(path: string, body?: unknown) => Promise<T>;
  delete: <T>(path: string) => Promise<T>;
};

function readString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function readNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function readNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function readNullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function readNotificationType(value: unknown): NotificationType {
  if (value === 'VARIANT_ALERT' || value === 'ORDER_UPDATE' || value === 'SYSTEM') {
    return value;
  }
  return 'SYSTEM';
}

function readCatalogAlertType(value: unknown): CatalogAlertType {
  return value === 'PRICE_DROP' ? 'PRICE_DROP' : 'BACK_IN_STOCK';
}

export function getNotificationTypeLabel(type: NotificationType): string {
  switch (type) {
    case 'VARIANT_ALERT':
      return 'Alerte produit';
    case 'ORDER_UPDATE':
      return 'Commande';
    case 'SYSTEM':
      return 'Information';
  }
}

export function getCatalogAlertTypeLabel(type: CatalogAlertType): string {
  return type === 'PRICE_DROP' ? 'Baisse de prix' : 'Retour en stock';
}

export function formatPriceExclTax(amount: number): string {
  return `${amount.toFixed(2).replace('.', ',')} € HT`;
}

export function parsePositivePrice(raw: string): number | null {
  const normalized = raw.trim().replace(/\s+/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) && parsed >= 0.01 ? Math.round(parsed * 100) / 100 : null;
}

export function validateUpdateAlertPrice(rawPrice: string, inclTax = false): string | undefined {
  if (!parsePositivePrice(rawPrice)) {
    return `Saisissez un prix cible ${inclTax ? 'TTC' : 'HT'} supérieur ou égal à 0,01 €.`;
  }
  return undefined;
}

const cents = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;

/** HT to TTC with the product's VAT rate (%), rounded to the cent. */
export function priceInclTax(exclTax: number, vatRate: number): number {
  return cents(exclTax * (1 + vatRate / 100));
}

/** TTC typed by the customer back to HT, as the API stores the target, rounded to the cent. */
export function priceExclTax(inclTax: number, vatRate: number): number {
  return cents(inclTax / (1 + vatRate / 100));
}

export function formatPriceInclTax(amount: number): string {
  return `${amount.toFixed(2).replace('.', ',')} € TTC`;
}

/** The product's name, or « Variante #id » for an alert created before the snapshot existed. */
export function catalogAlertName(alert: Pick<CatalogAlert, 'productName' | 'variantId'>): string {
  return alert.productName ?? `Variante #${alert.variantId}`;
}

/** The target as the customer reads and types it: TTC when the VAT rate is known, else HT as before. */
export function alertTargetText(alert: Pick<CatalogAlert, 'targetPriceExclTax' | 'vatRate'>): string {
  if (alert.targetPriceExclTax === null) return '';
  const amount = alert.vatRate === null ? alert.targetPriceExclTax : priceInclTax(alert.targetPriceExclTax, alert.vatRate);
  return amount.toFixed(2).replace('.', ',');
}

export function formatAlertTarget(alert: Pick<CatalogAlert, 'targetPriceExclTax' | 'vatRate'>): string {
  if (alert.targetPriceExclTax === null) return '';
  return alert.vatRate === null
    ? formatPriceExclTax(alert.targetPriceExclTax)
    : formatPriceInclTax(priceInclTax(alert.targetPriceExclTax, alert.vatRate));
}

/** The typed target, sent HT: converted from TTC when the VAT rate is known. Null when it is not a price. */
export function alertTargetExclTax(raw: string, vatRate: number | null): number | null {
  const typed = parsePositivePrice(raw);
  if (typed === null) return null;
  return vatRate === null ? typed : priceExclTax(typed, vatRate);
}

export function mapVariantAlertSummary(raw: unknown): VariantAlertSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  return {
    id: readNumber(source.id),
    variantId: readNumber(source.variantId),
    sku: readString(source.sku),
    productName: readString(source.productName),
    alertType: readString(source.alertType),
    currentStock: readNullableNumber(source.currentStock),
    threshold: readNullableNumber(source.threshold),
    resolved: Boolean(source.resolved),
  };
}

export function mapNotificationResponse(raw: unknown): UserNotification {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    id: readNumber(source.id),
    type: readNotificationType(source.type),
    title: readString(source.title),
    message: readString(source.message),
    read: Boolean(source.read),
    readAt: readNullableString(source.readAt),
    createdAt: readString(source.createdAt),
    variantAlert: mapVariantAlertSummary(source.variantAlert),
    productSlug: readNullableString(source.productSlug),
    variantId: readNullableNumber(source.variantId),
  };
}

export function mapNotificationListResponse(raw: unknown): UserNotification[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(mapNotificationResponse)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
}

export function mapUnreadCountResponse(raw: unknown): number {
  if (!raw || typeof raw !== 'object') return 0;
  const value = (raw as Record<string, unknown>).unreadCount;
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
}

export function mapCatalogAlertResponse(raw: unknown): CatalogAlert {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    id: readNumber(source.id),
    productId: readNullableNumber(source.productId),
    variantId: readNumber(source.variantId),
    alertType: readCatalogAlertType(source.alertType),
    targetPriceExclTax: readNullableNumber(source.targetPriceExclTax),
    active: Boolean(source.active),
    triggeredAt: readNullableString(source.triggeredAt),
    createdAt: readString(source.createdAt),
    productName: readNullableString(source.productName),
    productSlug: readNullableString(source.productSlug),
    vatRate: readNullableNumber(source.vatRate),
  };
}

export function mapCatalogAlertListResponse(raw: unknown): CatalogAlert[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(mapCatalogAlertResponse)
    .sort((a, b) => Number(b.active) - Number(a.active) || b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
}

export async function fetchNotifications(
  api: HttpClient,
  options: { unreadOnly?: boolean; signal?: AbortSignal } = {}
): Promise<UserNotification[]> {
  const query = options.unreadOnly ? '?unreadOnly=true' : '?unreadOnly=false';
  const data = await api.get<unknown>(`/api/v1/notifications${query}`, { signal: options.signal });
  return mapNotificationListResponse(data);
}

export async function fetchUnreadNotificationsCount(
  api: HttpClient,
  signal?: AbortSignal
): Promise<number> {
  const data = await api.get<unknown>('/api/v1/notifications/unread-count', { signal });
  return mapUnreadCountResponse(data);
}

export async function markNotificationAsRead(
  api: HttpClient,
  id: number
): Promise<UserNotification> {
  const data = await api.patch<unknown>(`/api/v1/notifications/${id}/read`);
  return mapNotificationResponse(data);
}

export async function markAllNotificationsAsRead(api: HttpClient): Promise<void> {
  await api.patch<void>('/api/v1/notifications/read-all');
}

export async function fetchCatalogAlerts(
  api: HttpClient,
  options: { activeOnly?: boolean; signal?: AbortSignal } = {}
): Promise<CatalogAlert[]> {
  const query = options.activeOnly ? '?activeOnly=true' : '?activeOnly=false';
  const data = await api.get<unknown>(`/api/v1/notifications/alerts${query}`, { signal: options.signal });
  return mapCatalogAlertListResponse(data);
}

export async function createCatalogAlert(
  api: Pick<HttpClient, 'post'>,
  payload: CreateCatalogAlertPayload
): Promise<CatalogAlert> {
  const data = await api.post<unknown>('/api/v1/notifications/alerts', payload);
  return mapCatalogAlertResponse(data);
}

export const ALERT_CREATED = 'Alerte créée. Retrouvez-la dans Notifications › Alertes.';
export const ALERT_ALREADY_FOLLOWED = 'Vous suivez déjà ce produit.';

/** Creates the alert and says how it went, for the product page. 409: an active alert of this type already exists. */
export async function followVariant(api: Pick<HttpClient, 'post'>, payload: CreateCatalogAlertPayload): Promise<string> {
  try {
    await createCatalogAlert(api, payload);
    return ALERT_CREATED;
  } catch (cause) {
    return (cause as { status?: number } | null)?.status === 409 ? ALERT_ALREADY_FOLLOWED : getApiErrorMessage(cause);
  }
}

export async function updateCatalogAlert(
  api: HttpClient,
  id: number,
  payload: UpdateCatalogAlertPayload
): Promise<CatalogAlert> {
  const data = await api.patch<unknown>(`/api/v1/notifications/alerts/${id}`, payload);
  return mapCatalogAlertResponse(data);
}

export async function deleteCatalogAlert(api: HttpClient, id: number): Promise<void> {
  await api.delete<void>(`/api/v1/notifications/alerts/${id}`);
}