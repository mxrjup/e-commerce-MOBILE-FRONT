import { View } from 'react-native';
import { useTheme } from '@/hooks/use-theme';

/** How far the cart is from free standard shipping: a hairline gauge, green once reached. */
export function FreeShippingGauge({ subtotal, threshold }: { subtotal: number; threshold: number }) {
  const theme = useTheme();
  const ratio = threshold > 0 ? Math.min(1, subtotal / threshold) : 1;
  return <View accessible={false} style={{ height: 3, borderRadius: 2, backgroundColor: theme.border, overflow: 'hidden' }}>
    <View style={{ height: 3, width: `${ratio * 100}%`, backgroundColor: ratio >= 1 ? theme.ok : theme.accent }} />
  </View>;
}
