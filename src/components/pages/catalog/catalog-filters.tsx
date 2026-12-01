import { StyleSheet, View } from 'react-native';
import { CatalogFilterGroup } from '@/components/pages/catalog/catalog-filter-group';
import { Button } from '@/components/shared/ui/button';
import { ThemedText } from '@/components/shared/ui/themed-text';
import { Type } from '@/constants/theme';
import { catalogKinds } from '@/services/catalog-api';
import { catalogFilterKeys, type ProductFilters } from '@/services/product-list';

export function CatalogFilters({ selected, onChange }: { selected: ProductFilters; onChange: (filters: ProductFilters) => void }) {
  const count = Object.values(selected).filter(Boolean).length;

  return <View style={styles.panel}>
    <ThemedText style={Type.small} themeColor="textSecondary">Combinez une catégorie, une marque et un univers.</ThemedText>
    {catalogKinds.map(kind => <CatalogFilterGroup key={kind} kind={kind} selected={selected[catalogFilterKeys[kind]]}
      onChange={value => onChange({ ...selected, [catalogFilterKeys[kind]]: value })} />)}
    <View style={styles.footer}>
      <ThemedText accessibilityLiveRegion="polite" style={Type.small} themeColor="textSecondary">
        {count === 0 ? 'Tous les articles.' : `${count} critère${count > 1 ? 's' : ''} sélectionné${count > 1 ? 's' : ''}.`}
      </ThemedText>
      <Button variant="quiet" label="Réinitialiser les filtres" disabled={count === 0} onPress={() => onChange({})} />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  panel: { gap: 8, paddingBottom: 8 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
});
