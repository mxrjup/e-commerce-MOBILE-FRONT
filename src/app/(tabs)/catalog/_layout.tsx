import { Stack } from 'expo-router';

/** The Catalogue tab is a stack: the catalog, then a shelf (category, brand, universe) above it, the bar staying visible. */
export default function CatalogStack() {
  return <Stack screenOptions={{ headerShown: false }}>
    <Stack.Screen name="index" options={{ title: 'Catalogue · log' }} />
    <Stack.Screen name="[kind]/[slug]" options={{ title: 'Rubrique · log' }} />
  </Stack>;
}
