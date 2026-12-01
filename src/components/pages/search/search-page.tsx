import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SearchProductCard } from '@/components/pages/search/search-product-card';
import { useProductSearch } from '@/components/pages/search/use-product-search';
import { Choice } from '@/components/shared/forms/choice';
import { IconButton } from '@/components/shared/navigation/app-header';
import { Icon } from '@/components/shared/ui/icon';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ThemedView } from '@/components/shared/ui/themed-view';
import { ControlSize, Gutter, MaxContentWidth, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** The product search: one field, suggestions while typing, recent searches, then results as rows. */
export function SearchPage() {
  const theme = useTheme();
  const search = useProductSearch();
  const [focused, setFocused] = useState(false);
  function submit(query: string) { Keyboard.dismiss(); search.submit(query); }
  return <ThemedView style={styles.root}><SafeAreaView style={styles.root}>
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.top}>
        <View style={styles.backRow}>
          <IconButton icon="back" label="Retour" onPress={() => router.canGoBack() ? router.back() : router.replace('/catalog')} />
          <ThemedText accessibilityRole="header" style={Type.heading}>Rechercher des produits</ThemedText>
        </View>
        <View style={[styles.field, { borderColor: focused ? theme.text : theme.borderStrong, borderWidth: focused ? 2 : 1, paddingLeft: focused ? 13 : 14 }]}>
          <Icon name="search" size={20} color={theme.textMuted} />
          <TextInput testID="product-search-input" value={search.query} onChangeText={search.change} onSubmitEditing={() => submit(search.query)}
            accessibilityLabel="Nom du produit" placeholder="Casque, SSD, clavier…" placeholderTextColor={theme.textMuted}
            maxLength={150} returnKeyType="search" autoCorrect={false} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
            style={[Type.body, styles.input, { color: theme.text }]} />
          {!!search.query && <Pressable accessibilityRole="button" accessibilityLabel="Effacer la recherche de produits" onPress={() => search.change('')} hitSlop={8} style={styles.clear}>
            <Icon name="close" size={18} color={theme.textMuted} />
          </Pressable>}
          <Pressable accessibilityRole="button" accessibilityLabel="Rechercher" accessibilityState={{ disabled: !search.query.trim() }} disabled={!search.query.trim()}
            onPress={() => submit(search.query)} style={({ pressed }) => [styles.go, { backgroundColor: search.query.trim() ? theme.accent : theme.border, opacity: pressed ? 0.8 : 1 }]}>
            <ThemedText style={[Type.small, styles.goText, { color: search.query.trim() ? theme.onAccent : theme.textMuted }]}>Rechercher</ThemedText>
          </Pressable>
        </View>
      </View>
      <FlatList style={styles.root} contentContainerStyle={styles.list} data={search.items} keyExtractor={item => String(item.id)} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        onEndReached={search.more} onEndReachedThreshold={0.3}
        ListHeaderComponent={<View style={styles.section}>
          {search.mode === 'history' && <>
            <ThemedText accessibilityRole="header" style={Type.label} themeColor="textMuted">Recherches récentes</ThemedText>
            {search.history.length === 0 && <ThemedText style={Type.body} themeColor="textSecondary">Aucune recherche récente.</ThemedText>}
            <View style={styles.history}>
              {search.history.map(query => <View key={query} style={[styles.recent, { borderColor: theme.borderStrong }]}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Relancer la recherche ${query}`} onPress={() => submit(query)} style={styles.recentLabel}>
                  <ThemedText style={Type.small} themeColor="textSecondary">{query}</ThemedText>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`Supprimer la recherche ${query}`} onPress={() => search.remove(query)} hitSlop={8} style={styles.recentRemove}>
                  <Icon name="close" size={14} color={theme.textMuted} />
                </Pressable>
              </View>)}
            </View>
          </>}
          {!!search.historyError && <ThemedText accessibilityRole="alert" themeColor="danger">{search.historyError}</ThemedText>}
          {search.mode !== 'history' && <ThemedText accessibilityLiveRegion="polite" style={Type.label} themeColor="textMuted">
            {search.mode === 'suggestions' ? 'Suggestions' : `Résultats pour « ${search.query} »${search.page >= 0 ? ` · ${search.total}` : ''}`}
          </ThemedText>}
        </View>}
        renderItem={({ item }) => search.mode === 'suggestions'
          ? <Pressable accessibilityRole="button" accessibilityLabel={`Rechercher ${item.title}`} onPress={() => submit(item.title)}
            style={({ pressed }) => [styles.suggestion, { opacity: pressed ? 0.6 : 1 }]}>
            <Icon name="search" size={18} color={theme.textMuted} />
            <ThemedText style={[Type.body, styles.suggestionText]}>{highlight(item.title, search.query)}</ThemedText>
            <Icon name="arrow-up-left" size={18} color={theme.textMuted} />
          </Pressable>
          : <SearchProductCard product={item} />}
        ListEmptyComponent={!search.loading && !search.error && search.mode !== 'history'
          ? <ThemedText accessibilityLiveRegion="polite" style={[Type.body, styles.gutter]} themeColor="textSecondary">{search.mode === 'suggestions' ? 'Aucune suggestion. Vous pouvez lancer la recherche.' : 'Aucun produit trouvé. Essayez un autre nom.'}</ThemedText> : undefined}
        ListFooterComponent={<View style={styles.section}>
          {search.loading && <View style={styles.loading}><ActivityIndicator color={theme.accent} /><ThemedText accessibilityLiveRegion="polite" themeColor="textSecondary">Chargement…</ThemedText></View>}
          {!!search.error && <><ThemedText accessibilityRole="alert">{search.error}</ThemedText><Choice label="Réessayer" onPress={search.retry} /></>}
          {search.mode === 'results' && !search.loading && !search.error && search.page + 1 < search.totalPages && <Choice label="Charger plus de produits" onPress={search.more} />}
        </View>} />
    </KeyboardAvoidingView>
  </SafeAreaView></ThemedView>;
}

/** The typed part stays regular, the completion is bold, as in the system keyboards' suggestions. */
function highlight(title: string, query: string) {
  const at = title.toLowerCase().indexOf(query.trim().toLowerCase());
  if (!query.trim() || at < 0) return title;
  const end = at + query.trim().length;
  return <>{title.slice(0, at) && <ThemedText style={styles.bold}>{title.slice(0, at)}</ThemedText>}{title.slice(at, end)}<ThemedText style={styles.bold}>{title.slice(end)}</ThemedText></>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { paddingHorizontal: Gutter, paddingBottom: Spacing.two, gap: Spacing.two, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  backRow: { flexDirection: 'row', alignItems: 'center', marginLeft: -12 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 26, minHeight: ControlSize.input + 2, paddingRight: 5 },
  input: { flex: 1, minHeight: ControlSize.touch, paddingVertical: 8 },
  clear: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  go: { borderRadius: 20, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
  goText: { fontWeight: '600' },
  list: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingBottom: Spacing.five },
  section: { gap: Spacing.small, paddingVertical: Spacing.three, paddingHorizontal: Gutter },
  gutter: { paddingHorizontal: Gutter },
  history: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  recent: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 17, height: 34, paddingLeft: 14, paddingRight: 6, gap: 4 },
  recentLabel: { justifyContent: 'center', height: '100%' },
  recentRemove: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: Gutter, minHeight: ControlSize.touch },
  suggestionText: { flex: 1 },
  bold: { fontWeight: '700' },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
