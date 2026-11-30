/**
 * Les frais de port et le montant minimum reglés dans le back-office (Paramètres), lus sur la route
 * publique de user-service. order-service applique les memes regles au moment de payer : l'ecran
 * ne fait qu'annoncer le prix qui sera demande.
 */
export type DeliveryMode = 'STANDARD' | 'EXPRESS' | 'CLICK_AND_COLLECT' | 'RELAY_POINT';

export type ShippingSettings = {
  standardShippingFee: number;
  expressShippingFee: number;
  freeShippingThreshold: number;
  minimumOrderAmount: number;
};

/** Le point relais n'est pas reglable dans le back-office : meme valeur fixe que order-service. */
export const RELAY_POINT_FEE = 3.5;

type Getter = { get<T>(path: string): Promise<T> };

export async function fetchShippingSettings(api: Getter): Promise<ShippingSettings> {
  const raw = await api.get<Partial<Record<keyof ShippingSettings, unknown>>>('/api/v1/store-settings');
  const read = (key: keyof ShippingSettings) => {
    const value = Number(raw?.[key]);
    if (raw?.[key] === null || raw?.[key] === undefined || !Number.isFinite(value) || value < 0) {
      throw new Error('Les frais de livraison sont indisponibles pour le moment.');
    }
    return value;
  };
  return {
    standardShippingFee: read('standardShippingFee'),
    expressShippingFee: read('expressShippingFee'),
    freeShippingThreshold: read('freeShippingThreshold'),
    minimumOrderAmount: read('minimumOrderAmount'),
  };
}

export function calculateShippingCost(mode: DeliveryMode, subtotalInclTax: number, settings: ShippingSettings): number {
  switch (mode) {
    case 'CLICK_AND_COLLECT':
      return 0;
    case 'RELAY_POINT':
      return RELAY_POINT_FEE;
    case 'STANDARD':
      return subtotalInclTax >= settings.freeShippingThreshold ? 0 : settings.standardShippingFee;
    case 'EXPRESS':
      return settings.expressShippingFee;
    default:
      return 0;
  }
}

/** Ce qu'il manque pour atteindre le minimum de commande (0 s'il est atteint). */
export function missingForMinimum(subtotalInclTax: number, settings: ShippingSettings): number {
  const missing = settings.minimumOrderAmount - subtotalInclTax;
  return missing > 0.004 ? Math.round(missing * 100) / 100 : 0;
}
