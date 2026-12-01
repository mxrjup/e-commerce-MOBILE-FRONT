import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { AuthProvider } from '@/hooks/use-auth';
import { Colors } from '@/constants/theme';

// Light only (PRODUCT.md): the navigation theme takes the log paper and ink.
const navigationTheme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: Colors.light.background, card: Colors.light.background, text: Colors.light.text, border: Colors.light.border, primary: Colors.light.accent } };

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    JetBrainsMono: require('@/assets/fonts/jetbrains-mono-regular.ttf'),
    'JetBrainsMono-SemiBold': require('@/assets/fonts/jetbrains-mono-semibold.ttf'),
  });

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <ThemeProvider value={navigationTheme}>
      <AuthProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" options={{ title: 'Accueil · log' }} />
        <Stack.Screen name="login" options={{ title: 'Connexion · log' }} />
        <Stack.Screen name="register" options={{ title: 'Inscription · log' }} />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="checkout" options={{ title: 'Paiement · log' }} />
        <Stack.Screen name="checkout-success" options={{ title: 'Commande validée · log' }} />
        <Stack.Screen name="checkout-cancel" options={{ title: 'Paiement annulé · log' }} />
        <Stack.Screen name="checkout-failure" options={{ title: 'Paiement échoué · log' }} />
        <Stack.Screen name="orders" options={{ title: 'Commandes · log' }} />
        <Stack.Screen name="orders/[id]" options={{ title: 'Suivi de commande · log' }} />
        <Stack.Screen name="profile" options={{ title: 'Profil · log' }} />
        <Stack.Screen name="notifications" options={{ title: 'Notifications · log' }} />
        <Stack.Screen name="notifications/alerts" options={{ title: 'Alertes catalogue · log' }} />
        <Stack.Screen name="support" options={{ title: 'SAV · log' }} />
        <Stack.Screen name="support/new" options={{ title: 'Nouveau ticket SAV · log' }} />
        <Stack.Screen name="support/[id]" options={{ title: 'Ticket SAV · log' }} />
        <Stack.Screen name="auth-callback" options={{ title: 'Connexion · log' }} />
      </Stack>
      </AuthProvider>
    </ThemeProvider>
  );
}