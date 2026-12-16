import { GestureHandlerRootView } from 'react-native-gesture-handler';
import '@/global.css';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SplashSequence } from '@/components/brand/SplashSequence';
import { ToastHost } from '@/components/ui/Toast';
import { useAppStore } from '@/store/use-app-store';
import { AppThemeProvider, useColors, useScheme } from '@/theme/ThemeProvider';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const hydrate = useAppStore((state) => state.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  return (
    <GestureHandlerRootView style={styles.flex}>
      <AppThemeProvider>
        <RootShell />
      </AppThemeProvider>
    </GestureHandlerRootView>
  );
}

function RootShell() {
  const colors = useColors();
  const scheme = useScheme();
  const segments = useSegments();
  const hydrated = useAppStore((state) => state.hydrated);
  const [animationDone, setAnimationDone] = useState(false);
  const showSplash = !hydrated || !animationDone;
  const onScan = (segments as string[]).includes('scan');

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors.background]);

  const navigationTheme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.card,
        text: colors.text,
        border: colors.border,
        notification: colors.accent,
      },
    };
  }, [colors, scheme]);

  return (
    <ThemeProvider value={navigationTheme}>
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <StatusBar style={showSplash || onScan || scheme === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'slide_from_right',
            animationDuration: 230,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="index" options={{ animation: 'none' }} />
          <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
        </Stack>
        <ToastHost />
        {showSplash ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="auto">
            <SplashSequence onFinish={() => setAnimationDone(true)} />
          </View>
        ) : null}
      </View>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
