import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AddressCard } from '@/components/pages/profile/address-card';
import { AddressForm } from '@/components/pages/profile/address-form';
import { ProfileDetailsCard } from '@/components/pages/profile/profile-details-card';
import { AppHeader } from '@/components/shared/navigation/app-header';
import { Button } from '@/components/shared/ui/button';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ThemedView } from '@/components/shared/ui/themed-view';
import { Gutter, MaxContentWidth, Radius, Spacing, Type } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { getApiErrorMessage } from '@/services/api-client';
import {
  createAddress,
  deleteAddress,
  fetchAddresses,
  fetchUserProfile,
  setDefaultAddress,
  updateAddress,
  updateUserProfile,
  type Address,
  type AddressPayload,
  type UserProfile,
  type UserProfileUpdatePayload,
} from '@/services/user-profile-api';

type AddressEditorState =
  | { mode: 'closed' }
  | { mode: 'create' }
  | { mode: 'edit'; address: Address };

// Keyed by the account id, not by the user object: the object is rebuilt each time the access token is
// refreshed, and a refresh during a save left the screen on « Chargement de votre profil… » (bug 3).
type LoadedState = {
  sub: string;
  profile: UserProfile | null;
  addresses: Address[];
  error: string;
};

export function ProfilePage() {
  const theme = useTheme();
  const { user, ready } = useAuth();
  const api = useApi();

  const [result, setResult] = useState<LoadedState>();
  const [reloadKey, setReloadKey] = useState(0);

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  const [editor, setEditor] = useState<AddressEditorState>({ mode: 'closed' });
  const [addressBusy, setAddressBusy] = useState(false);
  const [addressError, setAddressError] = useState('');
  const [addressSuccess, setAddressSuccess] = useState('');

  const sub = user?.sub;
  const current = sub && result?.sub === sub ? result : undefined;
  const profile = current?.profile ?? null;
  const addresses = current?.addresses ?? [];
  const loadError = current?.error ?? '';
  const loading = !!user && !current;
  const activeEditor: AddressEditorState = user ? editor : { mode: 'closed' };

  useEffect(() => {
    if (!sub) return;
    const controller = new AbortController();

    Promise.all([
      fetchUserProfile(api, controller.signal),
      fetchAddresses(api, controller.signal),
    ])
      .then(([loadedProfile, loadedAddresses]) => {
        if (controller.signal.aborted) return;
        setResult({
          sub,
          profile: loadedProfile,
          addresses: loadedAddresses,
          error: '',
        });
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setResult({
          sub,
          profile: null,
          addresses: [],
          error: getApiErrorMessage(cause),
        });
      });

    return () => {
      controller.abort();
    };
  }, [api, sub, reloadKey]);

  function retryLoad() {
    setResult(undefined);
    setReloadKey((value) => value + 1);
  }

  async function handleSaveProfile(payload: UserProfileUpdatePayload): Promise<boolean> {
    if (!user) return false;
    setSavingProfile(true);
    setProfileError('');
    setProfileSuccess('');
    try {
      const updated = await updateUserProfile(api, payload);
      setResult((prev) => ({
        sub: user.sub,
        profile: updated,
        addresses: prev?.addresses ?? [],
        error: '',
      }));
      setProfileSuccess('Vos informations ont été mises à jour.');
      return true;
    } catch (cause) {
      setProfileError(getApiErrorMessage(cause));
      return false;
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAddressSubmit(payload: AddressPayload) {
    if (!user || activeEditor.mode === 'closed') return;
    setAddressBusy(true);
    setAddressError('');
    setAddressSuccess('');
    try {
      if (activeEditor.mode === 'create') {
        await createAddress(api, payload);
        setAddressSuccess('Adresse ajoutée à votre carnet.');
      } else {
        await updateAddress(api, activeEditor.address.id, payload);
        setAddressSuccess('Adresse mise à jour.');
      }
      const refreshed = await fetchAddresses(api);
      setResult((prev) => ({
        sub: user.sub,
        profile: prev?.profile ?? null,
        addresses: refreshed,
        error: '',
      }));
      setEditor({ mode: 'closed' });
    } catch (cause) {
      setAddressError(getApiErrorMessage(cause));
    } finally {
      setAddressBusy(false);
    }
  }

  async function handleSetDefault(id: number) {
    if (!user) return;
    setAddressBusy(true);
    setAddressError('');
    setAddressSuccess('');
    try {
      await setDefaultAddress(api, id);
      const refreshed = await fetchAddresses(api);
      setResult((prev) => ({
        sub: user.sub,
        profile: prev?.profile ?? null,
        addresses: refreshed,
        error: '',
      }));
      setAddressSuccess('Adresse par défaut mise à jour.');
    } catch (cause) {
      setAddressError(getApiErrorMessage(cause));
    } finally {
      setAddressBusy(false);
    }
  }

  async function handleDeleteAddress(id: number) {
    if (!user) return;
    setAddressBusy(true);
    setAddressError('');
    setAddressSuccess('');
    try {
      await deleteAddress(api, id);
      const refreshed = await fetchAddresses(api);
      setResult((prev) => ({
        sub: user.sub,
        profile: prev?.profile ?? null,
        addresses: refreshed,
        error: '',
      }));
      if (activeEditor.mode === 'edit' && activeEditor.address.id === id) {
        setEditor({ mode: 'closed' });
      }
      setAddressSuccess('Adresse supprimée.');
    } catch (cause) {
      setAddressError(getApiErrorMessage(cause));
    } finally {
      setAddressBusy(false);
    }
  }

  return <ThemedView style={styles.root}><SafeAreaView style={styles.root}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
      <AppHeader back />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.head}>
          <ThemedText accessibilityRole="header" style={Type.title}>Profil et adresses</ThemedText>
          <ThemedText style={Type.body} themeColor="textSecondary">Vos informations personnelles et vos adresses de livraison.</ThemedText>
        </View>

        {!user && ready ? <View style={styles.block}>
          <ThemedText style={Type.body} themeColor="textSecondary">Connectez-vous pour consulter votre profil et gérer votre carnet d’adresses.</ThemedText>
          <Button label="Se connecter" onPress={() => router.navigate('/login')} />
        </View> : loading || !ready ? <ThemedText style={Type.body} themeColor="textSecondary">Chargement de votre profil…</ThemedText>
          : loadError ? <View style={styles.block}>
            <ThemedText style={Type.body} themeColor="danger">{loadError}</ThemedText>
            <Button variant="secondary" label="Réessayer" onPress={retryLoad} />
          </View> : <>
            {profile && <ProfileDetailsCard profile={profile} saving={savingProfile} saveError={profileError} saveSuccess={profileSuccess}
              onSave={handleSaveProfile} onClearFeedback={() => { setProfileError(''); setProfileSuccess(''); }} />}

            <View style={styles.block}>
              <View style={styles.sectionHead}>
                <ThemedText accessibilityRole="header" style={Type.heading}>Carnet d’adresses</ThemedText>
                <ThemedText style={Type.mono} themeColor="textMuted">{addresses.length} adresse{addresses.length > 1 ? 's' : ''}</ThemedText>
              </View>
              {!!addressSuccess && <View accessibilityLiveRegion="polite" style={[styles.banner, { backgroundColor: theme.okSoft }]}>
                <ThemedText style={Type.small} themeColor="ok">{addressSuccess}</ThemedText>
              </View>}
              {!!addressError && activeEditor.mode === 'closed' && <View accessibilityLiveRegion="polite" style={[styles.banner, { backgroundColor: theme.dangerSoft }]}>
                <ThemedText style={Type.small} themeColor="danger">{addressError}</ThemedText>
              </View>}
              {activeEditor.mode !== 'closed' && <AddressForm
                key={activeEditor.mode === 'edit' ? `edit-${activeEditor.address.id}` : 'create'}
                initialAddress={activeEditor.mode === 'edit' ? activeEditor.address : undefined}
                submitting={addressBusy} submitError={addressError} onSubmit={handleAddressSubmit}
                onCancel={() => { setAddressError(''); setEditor({ mode: 'closed' }); }} />}
              {addresses.length === 0 && activeEditor.mode === 'closed'
                ? <ThemedText style={Type.body} themeColor="textSecondary">Vous n’avez pas encore enregistré d’adresse de livraison.</ThemedText>
                : <View style={[styles.list, { borderTopColor: theme.border }]}>
                  {addresses.map((address) => <AddressCard key={address.id} address={address} busy={addressBusy}
                    onEdit={(selected) => { setAddressError(''); setAddressSuccess(''); setEditor({ mode: 'edit', address: selected }); }}
                    onSetDefault={handleSetDefault} onDelete={handleDeleteAddress} />)}
                </View>}
              {activeEditor.mode === 'closed' && <Button variant="secondary" icon="plus" label="Ajouter une adresse"
                onPress={() => { setAddressError(''); setAddressSuccess(''); setEditor({ mode: 'create' }); }} />}
            </View>
          </>}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView></ThemedView>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: Gutter, gap: Spacing.five, paddingBottom: Spacing.five, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' },
  head: { gap: Spacing.one },
  block: { gap: Spacing.small },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  banner: { borderRadius: Radius.control, padding: 12 },
  list: { borderTopWidth: 1 },
});
