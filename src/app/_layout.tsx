import { Stack, router, usePathname } from 'expo-router';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { LocationPermissionModal } from '@/components/LocationPermissionModal';
import { ManualLocationPicker } from '@/components/ManualLocationPicker';
import { Colors } from '@/config/theme';
import { useBootstrap } from '@/hooks/useBootstrap';
import { notificationDeepLink } from '@/services/notificationService';
import { useAppStore } from '@/store/appStore';

SplashScreen.preventAutoHideAsync();

function useNotificationObserver() {
  useEffect(() => {
    if (Platform.OS === 'web') return;

    function redirect(notification: Notifications.Notification) {
      const url = notificationDeepLink(notification.request.content.data);
      if (url) {
        router.push(url as never);
        Notifications.clearLastNotificationResponse();
      }
    }

    const last = Notifications.getLastNotificationResponse();
    if (last?.notification) {
      redirect(last.notification);
    }

    const received = Notifications.addNotificationReceivedListener(() => {
      void useAppStore.getState().noteIncomingPush();
    });

    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      redirect(response.notification);
    });

    return () => {
      received.remove();
      subscription.remove();
    };
  }, []);
}

export default function RootLayout() {
  useBootstrap();
  useNotificationObserver();
  const pathname = usePathname();
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin-notifications');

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
        <Stack.Screen name="admin-notifications" />
        <Stack.Screen name="admin" />
      </Stack>
      {isAdminRoute ? null : (
        <>
          <LocationPermissionModal />
          <ManualLocationPicker />
        </>
      )}
    </GestureHandlerRootView>
  );
}
