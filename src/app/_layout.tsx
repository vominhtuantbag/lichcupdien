import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { LocationPermissionModal } from '@/components/LocationPermissionModal';
import { ManualLocationPicker } from '@/components/ManualLocationPicker';
import { Colors } from '@/config/theme';
import { useBootstrap } from '@/hooks/useBootstrap';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useBootstrap();

  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: Colors.background }}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.background } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="facilities" />
        <Stack.Screen name="lookup" />
        <Stack.Screen name="weather-detail" />
        <Stack.Screen name="holidays" />
        <Stack.Screen name="calendar" />
        <Stack.Screen name="banner/[id]" />
      </Stack>
      <LocationPermissionModal />
      <ManualLocationPicker />
    </GestureHandlerRootView>
  );
}
