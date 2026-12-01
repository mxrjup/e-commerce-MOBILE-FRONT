import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LogWordmark } from '@/components/shared/brand/log-wordmark';
import { Icon } from '@/components/shared/ui/icon';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ControlSize, Fonts, Gutter } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * The top of a screen: the wordmark on a top-level screen, a back button on a
 * pushed one; the cart on the right with its count when `cartCount` is given.
 */
export function AppHeader({ back = false, backLabel = 'Retour', onBack, cartCount, right, padded = true }: { back?: boolean; backLabel?: string; onBack?: () => void; cartCount?: number; right?: ReactNode; padded?: boolean }) {
  const theme = useTheme();
  return <View style={[styles.bar, !padded && styles.flush]}>
    {back
      ? <IconButton icon="back" label={backLabel} onPress={onBack ?? (() => router.canGoBack() ? router.back() : router.navigate('/home'))} />
      : <LogWordmark />}
    <View style={styles.right}>
      {right}
      {cartCount !== undefined && <Pressable accessibilityRole="button" accessibilityLabel={cartCount > 0 ? `Panier, ${cartCount} article${cartCount > 1 ? 's' : ''}` : 'Panier'}
        onPress={() => router.navigate('/cart')} style={({ pressed }) => [styles.icon, { opacity: pressed ? 0.6 : 1 }]}>
        <Icon name="bag" color={theme.text} />
        {cartCount > 0 && <View style={[styles.badge, { backgroundColor: theme.accent }]}>
          <ThemedText style={[styles.badgeText, { color: theme.onAccent }]}>{cartCount > 99 ? '99+' : cartCount}</ThemedText>
        </View>}
      </Pressable>}
    </View>
  </View>;
}

export function IconButton({ icon, label, onPress }: { icon: 'back' | 'share' | 'heart' | 'close' | 'search'; label: string; onPress: () => void }) {
  const theme = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => [styles.icon, { opacity: pressed ? 0.6 : 1 }]}>
    <Icon name={icon} color={theme.text} />
  </Pressable>;
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Gutter, minHeight: 56 },
  flush: { paddingHorizontal: 0, marginLeft: -12 },
  right: { flexDirection: 'row', alignItems: 'center', marginRight: -12 },
  icon: { width: ControlSize.touch, height: ControlSize.touch, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 6, right: 4, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: Fonts.monoStrong, fontSize: 11, lineHeight: 14 },
});
