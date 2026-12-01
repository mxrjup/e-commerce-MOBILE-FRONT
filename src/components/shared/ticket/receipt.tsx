import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { TornEdge } from '@/components/shared/ticket/torn-edge';
import { useTheme } from '@/hooks/use-theme';

/** A piece of receipt paper: everything about money sits on one. Torn on top, optionally at the bottom too. */
export function Receipt({ children, torn = 'top', style, contentStyle }: {
  children: ReactNode; torn?: 'top' | 'both' | 'none'; style?: StyleProp<ViewStyle>; contentStyle?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  return <View style={style}>
    {torn !== 'none' && <TornEdge color={theme.backgroundElement} side="top" />}
    <View style={[styles.paper, { backgroundColor: theme.backgroundElement }, contentStyle]}>{children}</View>
    {torn === 'both' && <TornEdge color={theme.backgroundElement} side="bottom" />}
  </View>;
}

const styles = StyleSheet.create({ paper: { paddingHorizontal: 16, paddingVertical: 14, gap: 2 } });
