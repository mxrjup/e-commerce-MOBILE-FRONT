import { Tabs } from 'expo-router/js-tabs';
import { TabBar } from '@/components/shared/navigation/tab-bar';

/** The four top-level sections, reachable by thumb from the bottom bar (Material navigation bar, iOS tab bar). */
export default function TabsLayout() {
  // backBehavior history: « Retour » from a shelf goes back to the screen that opened it.
  return <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }} backBehavior="history">
    <Tabs.Screen name="home" options={{ title: 'Accueil' }} />
    <Tabs.Screen name="catalog" options={{ title: 'Catalogue' }} />
    <Tabs.Screen name="cart" options={{ title: 'Panier' }} />
    <Tabs.Screen name="account" options={{ title: 'Compte' }} />
  </Tabs>;
}
