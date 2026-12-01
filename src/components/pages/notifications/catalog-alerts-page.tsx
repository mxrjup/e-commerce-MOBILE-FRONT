import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CatalogAlertCard } from '@/components/pages/notifications/catalog-alert-card';
import { AppHeader } from '@/components/shared/navigation/app-header';
import { Button } from '@/components/shared/ui/button';
import { Chip } from '@/components/shared/ui/chip';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ThemedView } from '@/components/shared/ui/themed-view';
import { Gutter, MaxContentWidth, Radius, Spacing, Type } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { getApiErrorMessage } from '@/services/api-client';
import {
  deleteCatalogAlert,
  fetchCatalogAlerts,
  updateCatalogAlert,
  type CatalogAlert,
  type UpdateCatalogAlertPayload,
} from '@/services/notifications-api';

type LoadedAlertsState = {
  user: ReturnType<typeof useAuth>['user'];
  api: ReturnType<typeof useApi>;
  alerts: CatalogAlert[];
  error: string;
};

export function CatalogAlertsPage() {
  const theme = useTheme();
  const { user, ready } = useAuth();
  const api = useApi();

  const [result, setResult] = useState<LoadedAlertsState>();
  const [reloadKey, setReloadKey] = useState(0);
  const [activeOnly, setActiveOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const current = user && result?.user?.sub === user.sub ? result : undefined;
  const allAlerts = current?.alerts ?? [];
  const loadError = current?.error ?? '';
  const loading = !!user && !current;

  const visibleAlerts = activeOnly
    ? allAlerts.filter((item) => item.active)
    : allAlerts;

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();

    fetchCatalogAlerts(api, { activeOnly: false, signal: controller.signal })
      .then((alerts) => {
        if (controller.signal.aborted) return;
        setResult({
          user,
          api,
          alerts,
          error: '',
        });
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setResult({
          user,
          api,
          alerts: [],
          error: getApiErrorMessage(cause),
        });
      });

    return () => {
      controller.abort();
    };
  }, [api, user, reloadKey]);

  function retryLoad() {
    setResult(undefined);
    setReloadKey((value) => value + 1);
  }

  async function handleUpdate(id: number, payload: UpdateCatalogAlertPayload): Promise<boolean> {
    if (!user || busy) return false;
    setBusy(true);
    setActionError('');
    setActionSuccess('');
    try {
      await updateCatalogAlert(api, id, payload);
      const refreshed = await fetchCatalogAlerts(api, { activeOnly: false });
      setResult({
        user,
        api,
        alerts: refreshed,
        error: '',
      });
      setActionSuccess('Alerte mise à jour.');
      return true;
    } catch (cause) {
      setActionError(getApiErrorMessage(cause));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: number) {
    if (!user || busy) return;
    setBusy(true);
    setActionError('');
    setActionSuccess('');
    try {
      await deleteCatalogAlert(api, id);
      const refreshed = await fetchCatalogAlerts(api, { activeOnly: false });
      setResult({
        user,
        api,
        alerts: refreshed,
        error: '',
      });
      setActionSuccess('Alerte supprimée.');
    } catch (cause) {
      setActionError(getApiErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return <ThemedView style={styles.root}><SafeAreaView style={styles.root}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
      <AppHeader back backLabel="Retour au centre de notifications" onBack={() => router.canGoBack() ? router.back() : router.replace('/notifications')} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={[styles.head, styles.gutter]}>
          <ThemedText accessibilityRole="header" style={Type.title}>Produits suivis</ThemedText>
          <ThemedText style={Type.body} themeColor="textSecondary">Vous êtes prévenu quand un produit baisse de prix ou revient en stock.</ThemedText>
        </View>

        {!user && ready ? <View style={[styles.block, styles.gutter]}>
          <ThemedText style={Type.body} themeColor="textSecondary">Connectez-vous pour gérer vos alertes de prix et de retour en stock.</ThemedText>
          <Button label="Se connecter" onPress={() => router.navigate('/login')} />
        </View> : loading || !ready ? <ThemedText style={[Type.body, styles.gutter]} themeColor="textSecondary">Chargement de vos alertes…</ThemedText>
          : loadError ? <View style={[styles.block, styles.gutter]}>
            <ThemedText style={Type.body} themeColor="danger">{loadError}</ThemedText>
            <Button variant="secondary" label="Réessayer" onPress={retryLoad} />
          </View> : <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
              <Chip label={`Toutes (${allAlerts.length})`} selected={!activeOnly} onPress={() => setActiveOnly(false)} />
              <Chip label={`Actives (${allAlerts.filter((item) => item.active).length})`} selected={activeOnly} onPress={() => setActiveOnly(true)} />
            </ScrollView>
            {!!actionSuccess && <View accessibilityLiveRegion="polite" style={[styles.banner, { backgroundColor: theme.okSoft }]}>
              <ThemedText style={Type.small} themeColor="ok">{actionSuccess}</ThemedText>
            </View>}
            {!!actionError && <View accessibilityLiveRegion="polite" style={[styles.banner, { backgroundColor: theme.dangerSoft }]}>
              <ThemedText style={Type.small} themeColor="danger">{actionError}</ThemedText>
            </View>}
            {visibleAlerts.length === 0
              ? <ThemedText style={[Type.body, styles.gutter]} themeColor="textSecondary">{activeOnly ? 'Aucune alerte active pour le moment.' : 'Vous ne suivez aucun produit pour le moment.'}</ThemedText>
              : <View style={[styles.list, { borderTopColor: theme.border }]}>
                {visibleAlerts.map((alert) => <CatalogAlertCard key={alert.id} alert={alert} busy={busy} onUpdate={handleUpdate} onDelete={handleDelete} />)}
              </View>}
            {/* Une alerte se cree depuis la fiche du produit, qui connait sa variante, son nom et sa TVA. */}
            <View style={[styles.block, styles.gutter]}>
              <ThemedText style={Type.small} themeColor="textMuted">Pour suivre un autre produit, touchez « Être averti » sur sa fiche.</ThemedText>
              <Button variant="secondary" label="Voir le catalogue" onPress={() => router.navigate('/catalog')} />
            </View>
          </>}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView></ThemedView>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { gap: Spacing.three, paddingBottom: Spacing.five, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' },
  gutter: { paddingHorizontal: Gutter },
  head: { gap: Spacing.one },
  block: { gap: Spacing.small },
  filters: { gap: 8, paddingHorizontal: Gutter },
  banner: { borderRadius: Radius.control, padding: 12, marginHorizontal: Gutter },
  list: { borderTopWidth: 1 },
});
