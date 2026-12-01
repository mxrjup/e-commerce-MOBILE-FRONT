import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SupportTicketCard } from '@/components/pages/support/support-ticket-card';
import { AppHeader } from '@/components/shared/navigation/app-header';
import { Button } from '@/components/shared/ui/button';
import { Chip } from '@/components/shared/ui/chip';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ThemedView } from '@/components/shared/ui/themed-view';
import { Gutter, MaxContentWidth, Spacing, Type } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { getApiErrorMessage } from '@/services/api-client';
import {
  fetchMySupportTickets,
  isTicketActiveStatus,
  type SupportTicketSummary,
} from '@/services/support-api';

type TicketFilter = 'ALL' | 'ACTIVE' | 'CLOSED';

type LoadedSupportState = {
  user: ReturnType<typeof useAuth>['user'];
  api: ReturnType<typeof useApi>;
  tickets: SupportTicketSummary[];
  error: string;
};

export function SupportPage() {
  const theme = useTheme();
  const { user, ready } = useAuth();
  const api = useApi();

  const [result, setResult] = useState<LoadedSupportState>();
  const [reloadKey, setReloadKey] = useState(0);
  const [filter, setFilter] = useState<TicketFilter>('ALL');

  const current = user && result?.user?.sub === user.sub ? result : undefined;
  const allTickets = current?.tickets ?? [];
  const loadError = current?.error ?? '';
  const loading = !!user && !current;

  const activeCount = allTickets.filter((ticket) => isTicketActiveStatus(ticket.status)).length;
  const closedCount = allTickets.length - activeCount;

  const visibleTickets = allTickets.filter((ticket) => {
    if (filter === 'ACTIVE') return isTicketActiveStatus(ticket.status);
    if (filter === 'CLOSED') return !isTicketActiveStatus(ticket.status);
    return true;
  });

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();

    fetchMySupportTickets(api, { signal: controller.signal })
      .then((tickets) => {
        if (controller.signal.aborted) return;
        setResult({ user, api, tickets, error: '' });
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setResult({
          user,
          api,
          tickets: [],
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

  const filters: [TicketFilter, string][] = [['ALL', `Tous (${allTickets.length})`], ['ACTIVE', `En cours (${activeCount})`], ['CLOSED', `Résolus / fermés (${closedCount})`]];

  return <ThemedView style={styles.root}><SafeAreaView style={styles.root}>
    <AppHeader back />
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={[styles.head, styles.gutter]}>
        <ThemedText accessibilityRole="header" style={Type.title}>Service après-vente</ThemedText>
        <ThemedText style={Type.body} themeColor="textSecondary">Une question sur une commande ? Ouvrez une demande et échangez avec notre équipe.</ThemedText>
      </View>

      {!user && ready ? <View style={[styles.block, styles.gutter]}>
        <ThemedText style={Type.body} themeColor="textSecondary">Connectez-vous pour consulter vos tickets SAV et contacter le support.</ThemedText>
        <Button label="Se connecter" onPress={() => router.navigate('/login')} />
      </View> : loading || !ready ? <ThemedText style={[Type.body, styles.gutter]} themeColor="textSecondary">Chargement de vos tickets SAV…</ThemedText>
        : loadError ? <View style={[styles.block, styles.gutter]}>
          <ThemedText style={Type.body} themeColor="danger">{loadError}</ThemedText>
          <Button variant="secondary" label="Réessayer" onPress={retryLoad} />
        </View> : <>
          <View style={styles.gutter}>
            <Button label="Nouveau ticket" icon="plus" accessibilityLabel="Créer un nouveau ticket SAV" onPress={() => router.navigate('/support/new')} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            {filters.map(([value, label]) => <Chip key={value} label={label} selected={filter === value} onPress={() => setFilter(value)} />)}
          </ScrollView>
          {visibleTickets.length === 0
            ? <ThemedText style={[Type.body, styles.gutter]} themeColor="textSecondary">{filter === 'ALL' ? 'Vous n’avez ouvert aucun ticket SAV pour le moment.' : 'Aucun ticket dans cette catégorie.'}</ThemedText>
            : <View style={[styles.list, { borderTopColor: theme.border }]}>
              {visibleTickets.map((ticket) => <SupportTicketCard key={ticket.id} ticket={ticket}
                onPress={(ticketId) => router.navigate({ pathname: '/support/[id]', params: { id: String(ticketId) } })} />)}
            </View>}
        </>}
    </ScrollView>
  </SafeAreaView></ThemedView>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { gap: Spacing.three, paddingBottom: Spacing.five, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' },
  gutter: { paddingHorizontal: Gutter },
  head: { gap: Spacing.one },
  block: { gap: Spacing.small },
  filters: { gap: 8, paddingHorizontal: Gutter },
  list: { borderTopWidth: 1 },
});
