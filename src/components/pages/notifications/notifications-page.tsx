import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NotificationItemCard } from '@/components/pages/notifications/notification-item-card';
import { AppHeader } from '@/components/shared/navigation/app-header';
import { Button } from '@/components/shared/ui/button';
import { Chip } from '@/components/shared/ui/chip';
import { ListRow } from '@/components/shared/ui/list-row';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ThemedView } from '@/components/shared/ui/themed-view';
import { Gutter, MaxContentWidth, Radius, Spacing, Type } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { getApiErrorMessage } from '@/services/api-client';
import {
  fetchNotifications,
  fetchUnreadNotificationsCount,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  type UserNotification,
} from '@/services/notifications-api';

type LoadedNotificationsState = {
  user: ReturnType<typeof useAuth>['user'];
  api: ReturnType<typeof useApi>;
  notifications: UserNotification[];
  unreadCount: number;
  error: string;
};

export function NotificationsPage() {
  const theme = useTheme();
  const { user, ready } = useAuth();
  const api = useApi();

  const [result, setResult] = useState<LoadedNotificationsState>();
  const [reloadKey, setReloadKey] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const current = user && result?.user?.sub === user.sub ? result : undefined;
  const allNotifications = current?.notifications ?? [];
  const unreadCount = current?.unreadCount ?? 0;
  const loadError = current?.error ?? '';
  const loading = !!user && !current;

  const visibleNotifications = unreadOnly
    ? allNotifications.filter((item) => !item.read)
    : allNotifications;

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();

    Promise.all([
      fetchNotifications(api, { unreadOnly: false, signal: controller.signal }),
      fetchUnreadNotificationsCount(api, controller.signal),
    ])
      .then(([notifications, count]) => {
        if (controller.signal.aborted) return;
        setResult({
          user,
          api,
          notifications,
          unreadCount: count,
          error: '',
        });
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setResult({
          user,
          api,
          notifications: [],
          unreadCount: 0,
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

  async function handleMarkRead(id: number) {
    if (!user || actionBusy) return;
    setActionBusy(true);
    setActionError('');
    setActionSuccess('');
    try {
      const updated = await markNotificationAsRead(api, id);
      setResult((prev) => {
        const previousList = prev?.notifications ?? [];
        const nextList = previousList.map((item) => (item.id === id ? updated : item));
        const nextUnread = nextList.filter((item) => !item.read).length;
        return {
          user,
          api,
          notifications: nextList,
          unreadCount: nextUnread,
          error: '',
        };
      });
    } catch (cause) {
      setActionError(getApiErrorMessage(cause));
    } finally {
      setActionBusy(false);
    }
  }

  async function handleMarkAllRead() {
    if (!user || actionBusy || unreadCount === 0) return;
    setActionBusy(true);
    setActionError('');
    setActionSuccess('');
    try {
      await markAllNotificationsAsRead(api);
      const nowIso = new Date().toISOString();
      setResult((prev) => ({
        user,
        api,
        notifications: (prev?.notifications ?? []).map((item) =>
          item.read ? item : { ...item, read: true, readAt: nowIso }
        ),
        unreadCount: 0,
        error: '',
      }));
      setActionSuccess('Toutes vos notifications ont été marquées comme lues.');
    } catch (cause) {
      setActionError(getApiErrorMessage(cause));
    } finally {
      setActionBusy(false);
    }
  }

  return <ThemedView style={styles.root}><SafeAreaView style={styles.root}>
    <AppHeader back />
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={[styles.head, styles.gutter]}>
        <ThemedText accessibilityRole="header" style={Type.title}>Notifications</ThemedText>
        <ThemedText style={Type.body} themeColor="textSecondary">Vos commandes, les baisses de prix et les retours en stock que vous suivez.</ThemedText>
      </View>

      {!user && ready ? <View style={[styles.block, styles.gutter]}>
        <ThemedText style={Type.body} themeColor="textSecondary">Connectez-vous pour consulter vos notifications et configurer vos alertes.</ThemedText>
        <Button label="Se connecter" onPress={() => router.navigate('/login')} />
      </View> : loading || !ready ? <ThemedText style={[Type.body, styles.gutter]} themeColor="textSecondary">Chargement de vos notifications…</ThemedText>
        : loadError ? <View style={[styles.block, styles.gutter]}>
          <ThemedText style={Type.body} themeColor="danger">{loadError}</ThemedText>
          <Button variant="secondary" label="Réessayer" onPress={retryLoad} />
        </View> : <>
          <View style={[styles.gutter, styles.alerts, { borderColor: theme.border }]}>
            <ListRow icon="bell" label="Produits suivis" detail="Prix, stock" onPress={() => router.navigate('/notifications/alerts')} />
          </View>
          <View style={styles.toolbar}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
              <Chip label={`Toutes (${allNotifications.length})`} selected={!unreadOnly} onPress={() => setUnreadOnly(false)} />
              <Chip label={`Non lues (${unreadCount})`} selected={unreadOnly} onPress={() => setUnreadOnly(true)} />
            </ScrollView>
            {unreadCount > 0 && <Button variant="quiet" label="Tout marquer comme lu" accessibilityLabel="Marquer toutes les notifications comme lues"
              busy={actionBusy} onPress={() => void handleMarkAllRead()} style={styles.markAll} />}
          </View>
          {!!actionSuccess && <View accessibilityLiveRegion="polite" style={[styles.banner, styles.gutterMargin, { backgroundColor: theme.okSoft }]}>
            <ThemedText style={Type.small} themeColor="ok">{actionSuccess}</ThemedText>
          </View>}
          {!!actionError && <View accessibilityLiveRegion="polite" style={[styles.banner, styles.gutterMargin, { backgroundColor: theme.dangerSoft }]}>
            <ThemedText style={Type.small} themeColor="danger">{actionError}</ThemedText>
          </View>}
          {visibleNotifications.length === 0
            ? <ThemedText style={[Type.body, styles.gutter]} themeColor="textSecondary">{unreadOnly ? 'Vous n’avez aucune notification non lue.' : 'Vous n’avez reçu aucune notification pour le moment.'}</ThemedText>
            : <View style={[styles.list, { borderTopColor: theme.border }]}>
              {visibleNotifications.map((notification) => <NotificationItemCard key={notification.id} notification={notification} busy={actionBusy} onMarkRead={handleMarkRead} />)}
            </View>}
        </>}
    </ScrollView>
  </SafeAreaView></ThemedView>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { gap: Spacing.three, paddingBottom: Spacing.five, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' },
  gutter: { paddingHorizontal: Gutter },
  gutterMargin: { marginHorizontal: Gutter },
  head: { gap: Spacing.one },
  block: { gap: Spacing.small },
  alerts: { borderTopWidth: 1 },
  toolbar: { gap: Spacing.two },
  filters: { gap: 8, paddingHorizontal: Gutter },
  markAll: { alignSelf: 'flex-start', marginLeft: Gutter - 8 },
  banner: { borderRadius: Radius.control, padding: 12 },
  list: { borderTopWidth: 1 },
});
