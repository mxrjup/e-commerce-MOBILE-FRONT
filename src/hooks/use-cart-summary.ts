import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { type ApiCart, calculateCartTotals, cartLines } from '@/components/pages/cart/cart-logic';
import { useApi } from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';

/**
 * The number of articles and the total of the cart, read again each time the
 * screen comes into view (the cart badge and the mini receipt of the catalog).
 * Reading never creates a cart; a failure shows nothing rather than a wrong count.
 */
export function useCartSummary() {
  const api = useApi();
  const { user } = useAuth();
  const [summary, setSummary] = useState({ count: 0, total: 0 });
  useFocusEffect(useCallback(() => {
    let active = true;
    api.get<ApiCart>('/api/cart', { auth: Boolean(user) }).then((cart) => {
      const { subtotal, totalItems } = calculateCartTotals(cartLines(cart?.items));
      if (active) setSummary({ count: totalItems, total: subtotal });
    }).catch(() => { if (active) setSummary({ count: 0, total: 0 }); });
    return () => { active = false; };
  }, [api, user]));
  return summary;
}
