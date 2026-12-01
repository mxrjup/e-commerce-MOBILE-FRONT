import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '@/components/shared/ui/icon';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ControlSize, Radius, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger';

/**
 * The app's buttons. Primary is the stamp blue and the one action of a screen;
 * secondary is outlined; quiet is text only; danger names a destructive action.
 * `trailing` shows an amount after the label (« Passer commande · 338,24 € »).
 */
export function Button({ label, onPress, variant = 'primary', icon, trailing, disabled = false, busy = false, accessibilityLabel, style, testID }: {
  label: string; onPress: () => void; variant?: Variant; icon?: IconName; trailing?: string; disabled?: boolean; busy?: boolean;
  accessibilityLabel?: string; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const theme = useTheme();
  const off = disabled || busy;
  const background = variant === 'primary' ? (off ? theme.border : theme.accent) : 'transparent';
  const color = variant === 'primary' ? (off ? theme.textMuted : theme.onAccent) : variant === 'danger' ? theme.danger : theme.text;
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
    accessibilityState={{ disabled: off, busy }} disabled={off} onPress={onPress}
    style={({ pressed }) => [styles.base, variant === 'quiet' && styles.quiet,
      { backgroundColor: background, borderColor: variant === 'secondary' ? theme.borderStrong : 'transparent', opacity: pressed ? 0.82 : 1 }, style]}>
    {busy ? <ActivityIndicator color={color} /> : <View style={styles.row}>
      {icon && <Icon name={icon} size={19} color={color} strokeWidth={2} />}
      <ThemedText style={[Type.button, { color }]}>{label}</ThemedText>
      {!!trailing && <ThemedText style={[Type.mono, styles.trailing, { color }]}>· {trailing}</ThemedText>}
    </View>}
  </Pressable>;
}

const styles = StyleSheet.create({
  base: { minHeight: ControlSize.primary, borderRadius: Radius.pill, borderWidth: 1, paddingHorizontal: 22, justifyContent: 'center', alignItems: 'center' },
  quiet: { minHeight: ControlSize.touch, paddingHorizontal: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  trailing: { fontSize: 15, opacity: 0.88 },
});
