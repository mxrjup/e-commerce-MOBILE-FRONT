import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '@/components/shared/ui/icon';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { ControlSize, Fonts, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** A section that opens in place: a hairline row with its title, a count and a chevron. */
export function Accordion({ title, children, count = 0, summary, defaultExpanded = false, testID }: {
  title: string; children: ReactNode; count?: number; summary?: string; defaultExpanded?: boolean; testID?: string;
}) {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(defaultExpanded);
  const label = [title, count > 0 ? `${count} sélectionné${count > 1 ? 's' : ''}` : '', summary].filter(Boolean).join(', ');

  return <View style={styles.section}>
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded }} aria-expanded={expanded}
      onPress={() => setExpanded(value => !value)}
      style={({ pressed }) => [styles.header, { borderBottomColor: theme.border, opacity: pressed ? 0.7 : 1 }]}>
      <View style={styles.label}>
        <ThemedText style={Type.button}>{title}</ThemedText>
        {!!summary && <ThemedText style={Type.small} themeColor="textSecondary">{summary}</ThemedText>}
      </View>
      {count > 0 && <View style={[styles.count, { backgroundColor: theme.accent }]}><ThemedText style={[styles.countText, { color: theme.onAccent }]}>{count}</ThemedText></View>}
      <View style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }}><Icon name="chevron-down" size={20} color={theme.textSecondary} /></View>
    </Pressable>
    {expanded && <View style={styles.content}>{children}</View>}
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
  header: { minHeight: ControlSize.touch + 4, borderBottomWidth: 1, paddingVertical: Spacing.two, flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  label: { flex: 1, gap: 2 },
  count: { minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  countText: { fontFamily: Fonts.monoStrong, fontSize: 11, lineHeight: 14 },
  content: { gap: Spacing.two, paddingTop: Spacing.one },
});
