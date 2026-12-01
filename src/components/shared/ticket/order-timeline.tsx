import { StyleSheet, View } from 'react-native';
import { Icon } from '@/components/shared/ui/icon';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { OrderTrackingStep } from '@/services/order-status';

/**
 * The life of an order: steps done are solid ink, the current one takes the
 * stamp blue, those to come are dashed. The state reads in the line, not only the colour.
 */
export function OrderTimeline({ steps, hints = {} }: { steps: OrderTrackingStep[]; hints?: Partial<Record<OrderTrackingStep['key'], string>> }) {
  const theme = useTheme();
  return <View accessibilityRole="list">
    {steps.map((step, index) => {
      const last = index === steps.length - 1;
      const next = steps[index + 1];
      const done = step.state === 'complete';
      const current = step.state === 'current';
      const solidLine = done && next?.state === 'complete';
      const hint = step.date ?? hints[step.key];
      return <View key={step.key} style={styles.row} accessible accessibilityLabel={`${step.label}, ${done ? 'faite' : current ? 'en cours' : 'à venir'}${hint ? `, ${hint}` : ''}`}>
        <View style={styles.rail}>
          <View style={[styles.dot, done && { backgroundColor: theme.text, borderColor: theme.text },
            current && { backgroundColor: theme.accent, borderColor: theme.accent },
            !done && !current && [styles.upcoming, { borderColor: theme.borderStrong }]]}>
            {done && <Icon name="check" size={13} color={theme.background} strokeWidth={2.6} />}
            {current && <View style={[styles.core, { backgroundColor: theme.background }]} />}
          </View>
          {current && <View style={[styles.halo, { borderColor: theme.backgroundSelected }]} />}
          {!last && <View style={[styles.line, solidLine ? { borderColor: theme.text } : [styles.dashed, { borderColor: theme.borderStrong }]]} />}
        </View>
        <View style={styles.text}>
          <ThemedText style={[Type.body, styles.label, current && { color: theme.accent }, !done && !current && { color: theme.textMuted, fontWeight: '500' }]}>{step.label}</ThemedText>
          {!!hint && <ThemedText style={Type.small} themeColor="textMuted">{hint}</ThemedText>}
        </View>
      </View>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 14, minHeight: 58 },
  rail: { width: 24, alignItems: 'center' },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  upcoming: { borderStyle: 'dashed', backgroundColor: 'transparent' },
  core: { width: 8, height: 8, borderRadius: 4 },
  halo: { position: 'absolute', top: -5, width: 32, height: 32, borderRadius: 16, borderWidth: 5 },
  line: { flex: 1, borderLeftWidth: 2, marginVertical: 2 },
  dashed: { borderStyle: 'dashed' },
  text: { flex: 1, gap: 2, paddingTop: 1, paddingBottom: 14 },
  label: { fontWeight: '600' },
});
