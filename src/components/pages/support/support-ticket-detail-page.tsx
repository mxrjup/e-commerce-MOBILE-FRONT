import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TicketStatusBadge } from '@/components/pages/support/ticket-status-badge';
import { AppHeader, IconButton } from '@/components/shared/navigation/app-header';
import { Button } from '@/components/shared/ui/button';
import { ListRow } from '@/components/shared/ui/list-row';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ThemedView } from '@/components/shared/ui/themed-view';
import { Gutter, MaxContentWidth, Radius, Spacing, Type } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { getApiErrorMessage } from '@/services/api-client';
import {
  addSupportTicketMessage,
  fetchSupportTicketDetail,
  getTicketCategoryLabel,
  parsePositiveTicketId,
  validateTicketReply,
  type SupportTicketDetail,
} from '@/services/support-api';

type LoadedTicketDetailState = {
  ticketId: number;
  user: ReturnType<typeof useAuth>['user'];
  api: ReturnType<typeof useApi>;
  ticket: SupportTicketDetail | null;
  error: string;
};

export function SupportTicketDetailPage() {
  const theme = useTheme();
  const { user, ready } = useAuth();
  const api = useApi();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();

  const rawId = typeof id === 'string' ? id : Array.isArray(id) ? id[0] ?? '' : '';
  const ticketId = parsePositiveTicketId(rawId);

  const [result, setResult] = useState<LoadedTicketDetailState>();
  const [reloadKey, setReloadKey] = useState(0);
  const [replyContent, setReplyContent] = useState('');
  const [replyError, setReplyError] = useState<string | undefined>();
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');

  const replyInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const current =
    user && ticketId && result?.ticketId === ticketId && result.user?.sub === user.sub
      ? result
      : undefined;

  const ticket = current?.ticket ?? null;
  const loadError = current?.error ?? '';
  const loading = !!user && !!ticketId && !current;

  useEffect(() => {
    if (!user || !ticketId) return;
    const controller = new AbortController();

    fetchSupportTicketDetail(api, ticketId, controller.signal)
      .then((detail) => {
        if (controller.signal.aborted) return;
        setResult({
          ticketId,
          user,
          api,
          ticket: detail,
          error: '',
        });
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setResult({
          ticketId,
          user,
          api,
          ticket: null,
          error: getApiErrorMessage(cause),
        });
      });

    return () => {
      controller.abort();
    };
  }, [api, user, ticketId, reloadKey]);

  function retryLoad() {
    setResult(undefined);
    setReloadKey((value) => value + 1);
  }

  async function handleSendReply() {
    if (!user || !ticket || sending || ticket.status === 'CLOSED') return;

    const validationError = validateTicketReply(replyContent);
    setReplyError(validationError);
    setSendError('');
    if (validationError) {
      replyInputRef.current?.focus();
      return;
    }

    setSending(true);
    try {
      await addSupportTicketMessage(api, ticket.id, { content: replyContent.trim() });
      const refreshed = await fetchSupportTicketDetail(api, ticket.id);
      setResult({
        ticketId: ticket.id,
        user,
        api,
        ticket: refreshed,
        error: '',
      });
      setReplyContent('');
    } catch (cause) {
      setSendError(getApiErrorMessage(cause));
    } finally {
      setSending(false);
    }
  }

  const stamp = (iso: string | null | undefined) => iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';

  return <ThemedView style={styles.root}><SafeAreaView style={styles.root}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
      <AppHeader back backLabel="Retour aux tickets SAV" onBack={() => (router.canGoBack() ? router.back() : router.replace('/support'))}
        right={ticket ? <IconButton icon="refresh" label="Actualiser la conversation" onPress={retryLoad} /> : undefined} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {!user && ready ? <View style={styles.block}>
          <ThemedText style={Type.body} themeColor="textSecondary">Connectez-vous pour accéder à ce ticket SAV.</ThemedText>
          <Button label="Se connecter" onPress={() => router.navigate('/login')} />
        </View> : !ticketId ? <View style={styles.block}>
          <ThemedText accessibilityRole="header" style={Type.title}>Ticket introuvable</ThemedText>
          <ThemedText style={Type.body} themeColor="textSecondary">L’identifiant du ticket demandé est invalide.</ThemedText>
        </View> : loading || !ready ? <ThemedText style={Type.body} themeColor="textSecondary">Chargement du fil de discussion…</ThemedText>
          : loadError || !ticket ? <View style={styles.block}>
            <ThemedText style={Type.body} themeColor="danger">{loadError || 'Impossible de charger ce ticket.'}</ThemedText>
            <Button variant="secondary" label="Réessayer" onPress={retryLoad} />
          </View> : <>
            <View style={styles.head}>
              <ThemedText style={Type.label} themeColor="textMuted">{`Ticket n° ${ticket.id} · ${getTicketCategoryLabel(ticket.category)}`}</ThemedText>
              <ThemedText accessibilityRole="header" style={styles.subject}>{ticket.subject}</ThemedText>
              <View style={styles.metaRow}>
                <TicketStatusBadge status={ticket.status} />
                {!!ticket.createdAt && <ThemedText style={Type.caption} themeColor="textMuted">
                  {`Ouvert le ${new Date(ticket.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`}
                </ThemedText>}
              </View>
            </View>

            {(ticket.orderNumber || ticket.orderId !== null) && <View style={[styles.order, { borderColor: theme.border }]}>
              <ListRow icon="receipt" label={ticket.orderNumber ? `Commande ${ticket.orderNumber}` : `Commande n° ${ticket.orderId}`}
                detail={ticket.orderId !== null ? 'Suivi' : undefined}
                onPress={() => { if (ticket.orderId !== null) router.navigate({ pathname: '/orders/[id]', params: { id: String(ticket.orderId) } }); }} />
            </View>}

            <View style={styles.thread}>
              <ThemedText style={Type.label} themeColor="textMuted">{`Fil de discussion · ${ticket.messages.length}`}</ThemedText>
              {ticket.messages.length === 0 ? <ThemedText style={Type.body} themeColor="textSecondary">Aucun message dans ce fil de discussion.</ThemedText>
                : ticket.messages.map((item) => {
                  const isAgent = item.authorRole === 'AGENT';
                  return <View key={item.id} style={[styles.bubble, isAgent ? styles.agent : styles.customer,
                    { backgroundColor: isAgent ? theme.backgroundElement : theme.backgroundSelected }]}>
                    <View style={styles.bubbleHead}>
                      <ThemedText style={[Type.small, styles.author, !isAgent && { color: theme.accent }]}>{isAgent ? 'Conseiller SAV' : 'Vous'}</ThemedText>
                      {!!stamp(item.createdAt) && <ThemedText style={[Type.mono, styles.time]} themeColor="textMuted">{stamp(item.createdAt)}</ThemedText>}
                    </View>
                    <ThemedText style={Type.body}>{item.content}</ThemedText>
                  </View>;
                })}
            </View>

            {ticket.status === 'CLOSED' ? <View style={[styles.closed, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText style={Type.body} themeColor="textSecondary">Ce ticket est fermé. Ouvrez une nouvelle demande si vous avez besoin d’aide supplémentaire.</ThemedText>
              <Button variant="secondary" label="Ouvrir un nouveau ticket" onPress={() => router.navigate({
                pathname: '/support/new',
                params: ticket.orderId !== null && ticket.orderNumber ? { orderId: String(ticket.orderId), orderNumber: ticket.orderNumber } : undefined,
              })} />
            </View> : <View style={styles.block}>
              <ThemedText style={Type.label} themeColor="textMuted">Ajouter une réponse</ThemedText>
              {!!sendError && <View accessibilityLiveRegion="polite" style={[styles.error, { backgroundColor: theme.dangerSoft }]}>
                <ThemedText style={Type.small} themeColor="danger">{sendError}</ThemedText>
              </View>}
              <TextInput ref={replyInputRef} value={replyContent}
                onChangeText={(value) => { setReplyContent(value); if (replyError) setReplyError(undefined); }}
                accessibilityLabel="Votre réponse au service après-vente" placeholder="Votre message…" placeholderTextColor={theme.textMuted}
                multiline maxLength={5000} textAlignVertical="top" editable={!sending}
                style={[Type.body, styles.textarea, { color: theme.text, borderColor: replyError ? theme.danger : theme.borderStrong }]} />
              {!!replyError && <ThemedText style={Type.small} themeColor="danger">{replyError}</ThemedText>}
              <Button label={sending ? 'Envoi…' : 'Envoyer la réponse'} accessibilityLabel="Envoyer la réponse" busy={sending} onPress={() => void handleSendReply()} />
            </View>}
          </>}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView></ThemedView>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: Gutter, gap: Spacing.four, paddingBottom: Spacing.five, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' },
  block: { gap: Spacing.small },
  head: { gap: 4 },
  subject: { fontSize: 24, lineHeight: 29, fontWeight: '700', letterSpacing: -0.7 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 },
  order: { borderTopWidth: 1 },
  thread: { gap: Spacing.small },
  bubble: { borderRadius: Radius.card, paddingHorizontal: 14, paddingVertical: 10, gap: 4, maxWidth: '88%' },
  agent: { alignSelf: 'flex-start', borderTopLeftRadius: 4 },
  customer: { alignSelf: 'flex-end', borderTopRightRadius: 4 },
  bubbleHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  author: { fontWeight: '600' },
  time: { fontSize: 11 },
  closed: { borderRadius: Radius.panel, padding: 14, gap: Spacing.small },
  error: { borderRadius: Radius.control, padding: 12 },
  textarea: { minHeight: 104, borderWidth: 1, borderRadius: Radius.control, padding: 12 },
});
