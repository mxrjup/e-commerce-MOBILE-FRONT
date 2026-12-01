import { useEffect, useState } from 'react';
import { useApi } from '@/hooks/use-api';
import { fetchShippingSettings, type ShippingSettings } from '@/services/store-settings';

/** The store's shipping settings (back-office Paramètres), or null while unknown or unavailable. */
export function useShippingSettings() {
  const api = useApi();
  const [settings, setSettings] = useState<ShippingSettings | null>(null);
  useEffect(() => {
    let active = true;
    fetchShippingSettings(api).then((value) => { if (active) setSettings(value); }).catch(() => undefined);
    return () => { active = false; };
  }, [api]);
  return settings;
}
