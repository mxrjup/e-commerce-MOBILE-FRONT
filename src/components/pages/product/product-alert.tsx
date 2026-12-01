import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { Icon } from '@/components/shared/ui/icon';
import { ControlSize, Radius, Spacing, Type } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { followVariant } from '@/services/notifications-api';
import type { ProductDetail, ProductVariant } from '@/services/product-detail';
import { alertLabel, alertPayload } from './product-logic';

// « Être averti » for the selected variant: back in stock when it is sold out, a
// price drop (any drop) when it is on sale. A guest is sent to the login page.
// Keyed by the variant at the call site, so choosing another one resets the message.
export function ProductAlert({ product, variant }: { product: ProductDetail; variant: ProductVariant }) {
  const api = useApi();
  const { user } = useAuth();
  const theme = useTheme();
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');

  async function follow() {
    if (!user) {
      router.push('/login');
      return;
    }
    setSending(true);
    setMessage('');
    setMessage(await followVariant(api, alertPayload(product, variant)));
    setSending(false);
  }

  const label = alertLabel(variant, Boolean(user));
  return <View style={styles.group}>
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: sending, busy: sending }}
      disabled={sending} onPress={() => void follow()}
      style={({ pressed }) => [styles.button, { borderColor: theme.borderStrong, opacity: sending ? 0.6 : pressed ? 0.8 : 1 }]}>
      <Icon name="bell" size={18} color={theme.text} />
      <ThemedText style={[Type.small, styles.label]}>{label}</ThemedText>
    </Pressable>
    {!!message && <ThemedText accessibilityLiveRegion="polite" testID="product-alert-message">{message}</ThemedText>}
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: Spacing.two },
  button: { minHeight: ControlSize.touch, borderWidth: 1, borderRadius: Radius.pill, paddingHorizontal: Spacing.three, flexDirection: 'row', gap: 8, alignItems: 'center', alignSelf: 'flex-start' },
  label: { fontWeight: '600' },
});
