import { Text } from 'react-native';
import { useTheme } from '@/hooks/use-theme';

/** The wordmark « log. »: lowercase, tight, the full stop in stamp blue. Provisional until the logo is redrawn. */
export function LogWordmark({ size = 30, inverse = false }: { size?: number; inverse?: boolean }) {
  const theme = useTheme();
  return <Text accessibilityRole="header" accessibilityLabel="log" allowFontScaling={false}
    style={{ fontSize: size, lineHeight: size * 1.15, fontWeight: '800', letterSpacing: -size * 0.045, color: inverse ? theme.onHero : theme.text }}>
    log<Text style={{ color: theme.accent }}>.</Text>
  </Text>;
}
