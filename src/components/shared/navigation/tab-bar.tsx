import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type ApiCart, calculateCartTotals, cartLines } from '@/components/pages/cart/cart-logic';
import { Icon, type IconName } from '@/components/shared/ui/icon';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { Fonts, TabBarHeight } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';

const icons: Record<string, IconName> = { home: 'home', catalog: 'grid', cart: 'bag', account: 'user' };

/**
 * The bottom bar. On Android the active destination sits in a tinted pill
 * (Material 3 navigation bar); on iOS it takes the tint only. The cart shows
 * its article count, read again whenever the active tab changes.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const count = useCartCount(state.index);
  const active = state.routes[state.index]?.name;
  return <View accessibilityRole="tablist" style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8), backgroundColor: theme.background, borderTopColor: theme.border }]}>
    {state.routes.filter(route => icons[route.name]).map((route) => {
      const focused = route.name === active;
      const label = String(descriptors[route.key].options.title ?? route.name);
      const badge = route.name === 'cart' && count > 0 ? count : 0;
      const color = focused ? (Platform.OS === 'ios' ? theme.accent : theme.text) : theme.textMuted;
      const onPress = () => {
        const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
        const onTab = state.routes[state.index]?.key === route.key;
        if (!onTab && !event.defaultPrevented) navigateToTab(route.key);
      };
      return <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: focused }}
        accessibilityLabel={badge ? `${label}, ${badge} article${badge > 1 ? 's' : ''}` : label}
        onPress={onPress} style={styles.item}>
        <View style={[styles.pill, Platform.OS !== 'ios' && focused && { backgroundColor: theme.backgroundSelected }]}>
          <Icon name={icons[route.name] ?? 'grid'} color={Platform.OS !== 'ios' && focused ? theme.accent : color} strokeWidth={focused ? 2 : 1.75} />
          {badge > 0 && <View style={[styles.badge, { backgroundColor: theme.accent, borderColor: theme.background }]}>
            <ThemedText style={[styles.badgeText, { color: theme.onAccent }]}>{badge > 99 ? '99+' : badge}</ThemedText>
          </View>}
        </View>
        <ThemedText style={[styles.label, { color, fontWeight: focused ? '600' : '500' }]}>{label}</ThemedText>
      </Pressable>;
    })}
  </View>;
}

function useCartCount(activeIndex: number) {
  const api = useApi();
  const { user } = useAuth();
  const [count, setCount] = useState(0);
  useEffect(() => {
    let active = true;
    api.get<ApiCart>('/api/cart', { auth: Boolean(user) })
      .then((cart) => { if (active) setCount(calculateCartTotals(cartLines(cart?.items)).totalItems); })
      .catch(() => { if (active) setCount(0); });
    return () => { active = false; };
  }, [api, user, activeIndex]);
  return count;
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 8, minHeight: TabBarHeight },
  item: { flex: 1, alignItems: 'center', gap: 4, minHeight: 48 },
  pill: { width: 60, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, lineHeight: 16 },
  badge: { position: 'absolute', top: -1, right: 8, minWidth: 18, height: 18, borderRadius: 9, borderWidth: 2, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: Fonts.monoStrong, fontSize: 10, lineHeight: 12 },
});
