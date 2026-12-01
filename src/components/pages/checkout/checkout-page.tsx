import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { SafeAreaView } from 'react-native-safe-area-context';

import { type ApiCart, type CartLine, cartLines, getLineTotalInclTax } from '@/components/pages/cart/cart-logic';
import { AddressForm } from '@/components/pages/profile/address-form';
import { formatPrice } from '@/components/shared/catalog/catalog-products';
import { AppHeader } from '@/components/shared/navigation/app-header';
import { Leader } from '@/components/shared/ticket/leader';
import { Receipt } from '@/components/shared/ticket/receipt';
import { ReceiptRow } from '@/components/shared/ticket/receipt-row';
import { Button } from '@/components/shared/ui/button';
import { Icon } from '@/components/shared/ui/icon';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ThemedView } from '@/components/shared/ui/themed-view';
import { Fonts, Gutter, MaxContentWidth, Radius, Spacing, Type } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { getApiErrorMessage } from '@/services/api-client';
import {
  createAddress,
  fetchAddresses,
  type Address,
  type AddressPayload,
} from '@/services/user-profile-api';
import { prepareCheckoutAddressPayload, selectCheckoutAddress } from '@/services/checkout-address';
import {
  calculateShippingCost,
  type DeliveryMode,
  fetchShippingSettings,
  missingForMinimum,
  type ShippingSettings,
} from '@/services/store-settings';
import { CHECKOUT_RETURN_PREFIX, checkoutFailureMessage, checkoutReturnRoute, isSafeStripeCheckoutUrl } from '@/services/checkout-payment';

// No delay is promised: the back-office sets fees, not delivery times.
const deliveryOptions: { value: DeliveryMode; label: string; description: (settings: ShippingSettings | null) => string }[] = [
  { value: 'STANDARD', label: 'Standard', description: (s) => s ? `À domicile · offerte dès ${formatPrice(s.freeShippingThreshold)}` : 'À domicile' },
  { value: 'EXPRESS', label: 'Express', description: () => 'À domicile, en priorité' },
  { value: 'RELAY_POINT', label: 'Point relais', description: () => 'Dans le point relais de votre choix' },
  { value: 'CLICK_AND_COLLECT', label: 'Retrait en magasin', description: () => 'Gratuit' },
];

export function CheckoutPage() {
  const theme = useTheme();
  const api = useApi();
  const { user } = useAuth();
  const [items, setItems] = useState<CartLine[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
  const [selectedDelivery, setSelectedDelivery] = useState<DeliveryMode>('STANDARD');
  const [loading, setLoading] = useState(Boolean(user));
  const [submitting, setSubmitting] = useState(false);
  const [addressEditorOpen, setAddressEditorOpen] = useState(false);
  const [addressSubmitting, setAddressSubmitting] = useState(false);
  const [addressError, setAddressError] = useState('');
  const [error, setError] = useState('');
  const [settings, setSettings] = useState<ShippingSettings | null>(null);

  useEffect(() => {
    if (!user) return;

    let active = true;
    Promise.all([
      api.get<ApiCart>('/api/cart'),
      fetchAddresses(api),
      fetchShippingSettings(api),
    ])
      .then(([cartData, nextAddresses, nextSettings]) => {
        if (!active) return;

        setSettings(nextSettings);

        setItems(cartLines(cartData?.items));
        setAddresses(nextAddresses);

        if (nextAddresses.length > 0) {
          setSelectedAddressId(selectCheckoutAddress(nextAddresses)?.id ?? null);
        } else {
          setSelectedAddressId(null);
        }

        setError('');
      })
      .catch((cause) => {
        if (!active) return;
        setError(getApiErrorMessage(cause));
        setItems([]);
        setAddresses([]);
        setSelectedAddressId(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [api, user]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + getLineTotalInclTax(item), 0),
    [items],
  );

  const shippingCost = useMemo(
    () => (settings ? calculateShippingCost(selectedDelivery, subtotal, settings) : 0),
    [selectedDelivery, subtotal, settings],
  );

  const total = subtotal + shippingCost;
  const missing = settings ? missingForMinimum(subtotal, settings) : 0;
  const blocked = submitting || addressEditorOpen || items.length === 0 || selectedAddressId === null || !settings || missing > 0;

  async function confirmOrder() {
    if (!user) return;
    if (!selectedAddressId) {
      setError('Ajoutez une adresse de livraison avant de confirmer votre commande.');
      return;
    }
    if (items.length === 0) {
      setError('Votre panier est vide. Ajoutez un article avant de valider.');
      return;
    }
    if (!settings || missing > 0) return;

    setSubmitting(true);
    setError('');

    try {
      const response = await api.post<{ stripeCheckoutUrl?: string; orderId?: number; orderNumber?: string }>('/api/orders/checkout', {
        shippingAddressId: selectedAddressId,
        deliveryMode: selectedDelivery,
        items: items.map((item) => ({ variantId: item.variantId || item.id, quantity: item.quantity })),
      });

      if (isSafeStripeCheckoutUrl(response?.stripeCheckoutUrl)) {
        if (Platform.OS === 'web') {
          await WebBrowser.openBrowserAsync(response.stripeCheckoutUrl);
        } else {
          // An auth session, not a plain browser: it closes by itself when Stripe's return page
          // opens ecommerce://checkout-..., and hands us that link to show the right screen.
          const result = await WebBrowser.openAuthSessionAsync(response.stripeCheckoutUrl, CHECKOUT_RETURN_PREFIX, {
            showInRecents: true,
          });
          const route = result.type === 'success' ? checkoutReturnRoute(result.url) : null;
          if (route) router.navigate(route);
        }
      } else {
        throw new Error('Le lien de paiement Stripe est invalide ou indisponible.');
      }
    } catch (cause) {
      const message = checkoutFailureMessage(cause);
      setError(message);
      router.navigate({ pathname: '/checkout-failure', params: { reason: message } });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddressSubmit(payload: AddressPayload): Promise<void> {
    setAddressSubmitting(true);
    setAddressError('');
    try {
      const created = await createAddress(api, prepareCheckoutAddressPayload(payload, addresses.length));
      const refreshed = await fetchAddresses(api);
      setAddresses(refreshed);
      setSelectedAddressId(created.id);
      setAddressEditorOpen(false);
      setError('');
    } catch (cause) {
      setAddressError(getApiErrorMessage(cause));
    } finally {
      setAddressSubmitting(false);
    }
  }

  return <ThemedView style={styles.root}><SafeAreaView style={styles.root}>
    <AppHeader back />
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <ThemedText accessibilityRole="header" style={Type.title}>Commande</ThemedText>
      <View style={styles.stepper} accessible accessibilityLabel="Étape 1 sur 2 : livraison. Étape 2 : paiement sur Stripe.">
        <View style={styles.step}><View style={[styles.stepDot, { backgroundColor: theme.accent }]}><ThemedText style={[styles.stepNumber, { color: theme.onAccent }]}>1</ThemedText></View><ThemedText style={[Type.small, styles.stepLabel]}>Livraison</ThemedText></View>
        <View style={[styles.stepRule, { borderColor: theme.borderStrong }]} />
        <View style={styles.step}><View style={[styles.stepDot, styles.stepNext, { borderColor: theme.textMuted }]}><ThemedText style={[styles.stepNumber, { color: theme.textMuted }]}>2</ThemedText></View><ThemedText style={Type.small} themeColor="textMuted">Paiement</ThemedText></View>
      </View>

      {!user ? <View style={styles.block}>
        <ThemedText style={Type.body} themeColor="textSecondary">Connectez-vous pour finaliser votre commande.</ThemedText>
        <Button label="Se connecter" onPress={() => router.navigate('/login')} />
      </View> : loading ? <ThemedText style={Type.body} themeColor="textSecondary">Chargement de votre panier…</ThemedText> : <>
        {error ? <View style={[styles.notice, { backgroundColor: theme.dangerSoft }]}><ThemedText style={Type.small} themeColor="danger">{error}</ThemedText></View> : null}

        <View style={styles.block}>
          <ThemedText accessibilityRole="header" style={Type.heading}>Adresse</ThemedText>
          {addressEditorOpen ? <AddressForm submitting={addressSubmitting} submitError={addressError} onSubmit={handleAddressSubmit}
            onCancel={() => { setAddressError(''); setAddressEditorOpen(false); }} /> : <>
            {addresses.length === 0 ? <ThemedText style={Type.body} themeColor="textSecondary">Ajoutez une adresse pour pouvoir confirmer votre commande.</ThemedText>
              : addresses.map((address) => {
                const selected = selectedAddressId === address.id;
                return <Pressable key={address.id} accessibilityRole="radio" accessibilityState={{ checked: selected, selected }}
                  accessibilityLabel={`${address.label}, ${address.recipient}, ${address.street}, ${address.zipCode} ${address.city}`}
                  onPress={() => setSelectedAddressId(address.id)}
                  style={({ pressed }) => [styles.option, { borderColor: selected ? theme.accent : theme.borderStrong, borderWidth: selected ? 2 : 1, padding: selected ? 13 : 14, opacity: pressed ? 0.8 : 1 }]}>
                  <Icon name="pin" size={20} color={selected ? theme.accent : theme.textMuted} />
                  <View style={styles.optionText}>
                    <ThemedText style={[Type.body, styles.strong]}>{address.recipient}</ThemedText>
                    <ThemedText style={Type.small} themeColor="textSecondary">{address.street}{address.complement ? `, ${address.complement}` : ''}</ThemedText>
                    <ThemedText style={Type.small} themeColor="textSecondary">{address.zipCode} {address.city}, {address.country}</ThemedText>
                  </View>
                  <ThemedText style={Type.label} themeColor="textMuted">{address.label}</ThemedText>
                </Pressable>;
              })}
            <Button variant="quiet" icon="plus" label={addresses.length === 0 ? 'Ajouter une adresse' : 'Ajouter une autre adresse'}
              onPress={() => { setAddressError(''); setAddressEditorOpen(true); }} style={styles.addAddress} />
          </>}
        </View>

        <View style={styles.block}>
          <ThemedText accessibilityRole="header" style={Type.heading}>Mode de livraison</ThemedText>
          {deliveryOptions.map((option) => {
            const selected = selectedDelivery === option.value;
            const cost = settings ? calculateShippingCost(option.value, subtotal, settings) : null;
            return <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ checked: selected, selected }}
              accessibilityLabel={`${option.label}, ${cost === null ? '' : cost === 0 ? 'offerte' : formatPrice(cost)}`}
              onPress={() => setSelectedDelivery(option.value)}
              style={({ pressed }) => [styles.option, styles.mode, { borderColor: selected ? theme.accent : theme.borderStrong, borderWidth: selected ? 2 : 1, padding: selected ? 13 : 14, opacity: pressed ? 0.8 : 1 }]}>
              <View style={[styles.radio, { borderColor: selected ? theme.accent : theme.borderStrong, borderWidth: selected ? 6 : 2 }]} />
              <View style={styles.optionText}>
                <ThemedText style={[Type.body, styles.strong]}>{option.label}</ThemedText>
                <ThemedText style={Type.caption} themeColor="textMuted">{option.description(settings)}</ThemedText>
              </View>
              <ThemedText style={[Type.money, cost === 0 && { color: theme.ok }]}>{cost === null ? '…' : cost === 0 ? 'offerte' : formatPrice(cost)}</ThemedText>
            </Pressable>;
          })}
        </View>

        <View style={styles.block}>
          <ThemedText accessibilityRole="header" style={Type.heading}>Récapitulatif</ThemedText>
          {items.length === 0 ? <ThemedText style={Type.body} themeColor="textSecondary">Votre panier est vide.</ThemedText> : <Receipt torn="both" style={styles.receipt}>
            {items.map((item) => <ReceiptRow key={item.id} label={item.quantity > 1 ? `${item.name} × ${item.quantity}` : item.name} value={formatPrice(getLineTotalInclTax(item))} />)}
            <View style={[styles.rule, { borderColor: theme.borderStrong }]} />
            <ReceiptRow label="Sous-total" value={formatPrice(subtotal)} />
            <ReceiptRow label="Livraison" value={shippingCost === 0 ? 'offerte' : formatPrice(shippingCost)} tone={shippingCost === 0 ? 'ok' : 'default'} />
            <ReceiptRow label="Total TTC" value={formatPrice(total)} total />
          </Receipt>}
          {settings && missing > 0 ? <ThemedText accessibilityRole="alert" style={Type.small} themeColor="danger">
            {`Le minimum de commande est de ${formatPrice(settings.minimumOrderAmount)} (hors livraison) : il manque ${formatPrice(missing)}.`}
          </ThemedText> : null}
        </View>
      </>}
    </ScrollView>
    {!!user && !loading && <View style={[styles.footer, { borderTopColor: theme.border, backgroundColor: theme.background }]}>
      <View style={styles.footerTotal}>
        <ThemedText style={Type.small} themeColor="textSecondary">Total TTC · {items.reduce((n, item) => n + item.quantity, 0)} article{items.reduce((n, item) => n + item.quantity, 0) > 1 ? 's' : ''}</ThemedText>
        <Leader />
        <ThemedText style={Type.moneyLarge}>{formatPrice(total)}</ThemedText>
      </View>
      <Button label={submitting ? 'Ouverture du paiement…' : 'Payer avec Stripe'} icon="lock" disabled={blocked} busy={submitting} onPress={() => void confirmOrder()} />
    </View>}
  </SafeAreaView></ThemedView>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: Gutter, paddingBottom: Spacing.five, gap: Spacing.four, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: -Spacing.two },
  step: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepDot: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  stepNext: { borderWidth: 1.5 },
  stepNumber: { fontFamily: Fonts.monoStrong, fontSize: 12, lineHeight: 15 },
  stepLabel: { fontWeight: '600' },
  stepRule: { flex: 1, borderTopWidth: 1.5, borderStyle: 'dashed' },
  block: { gap: Spacing.small },
  notice: { borderRadius: Radius.control, padding: 12 },
  option: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderRadius: Radius.panel },
  mode: { alignItems: 'center' },
  optionText: { flex: 1, gap: 2 },
  strong: { fontWeight: '600' },
  radio: { width: 20, height: 20, borderRadius: 10 },
  addAddress: { alignSelf: 'flex-start' },
  receipt: { marginHorizontal: -6 },
  rule: { borderTopWidth: 1.5, borderStyle: 'dashed', marginVertical: 6 },
  footer: { borderTopWidth: 1, paddingHorizontal: Gutter, paddingTop: Spacing.small, paddingBottom: Spacing.small, gap: Spacing.small },
  footerTotal: { flexDirection: 'row', alignItems: 'flex-end' },
});
