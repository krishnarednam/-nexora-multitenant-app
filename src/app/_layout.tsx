import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { LaunchScreen } from '@/components/brand/LaunchScreen';
import { OfflineBanner } from '@/components/OfflineBanner';
import { queryClient } from '@/lib/query';
import { useSession } from '@/state/session';
import { ThemeProvider } from '@/theme/ThemeProvider';

SplashScreen.preventAutoHideAsync().catch(() => undefined);
// The animated LaunchScreen starts identical to the native splash, so a quick cut is invisible.
SplashScreen.setOptions({ duration: 150, fade: true });

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  const status = useSession((s) => s.status);
  const boot = useSession((s) => s.boot);
  const signedIn = useSession((s) => Boolean(s.session));
  const hasCompany = useSession((s) => Boolean(s.company));
  const bootError = useSession((s) => s.bootError);
  const greeting = useSession((s) =>
    s.session ? `Welcome back, ${s.session.user.name.split(' ')[0]}` : s.company ? `Opening ${s.company.name}` : undefined,
  );
  const [launchDone, setLaunchDone] = useState(false);

  useEffect(() => {
    void boot();
  }, [boot]);

  // A font failure must never block the app: fall back to the system font.
  const fontsDone = fontsLoaded || Boolean(fontError);
  const ready = fontsDone && status === 'ready';
  const hideNativeSplash = useCallback(() => SplashScreen.hideAsync().catch(() => undefined), []);
  const onLaunchExited = useCallback(() => setLaunchDone(true), []);

  return (
    <View style={{ flex: 1, backgroundColor: '#0B0E14' }}>
      {/* The app mounts underneath while the launch screen is still covering it, so there is no blank frame. */}
      {ready && <App signedIn={signedIn} hasCompany={hasCompany} />}
      {!launchDone && (
        <LaunchScreen
          done={ready}
          error={status === 'error' ? bootError : null}
          message={greeting}
          fontsReady={fontsLoaded}
          onRetry={() => void boot()}
          onLayout={hideNativeSplash}
          onExited={onLaunchExited}
        />
      )}
    </View>
  );
}

function App({ signedIn, hasCompany }: { signedIn: boolean; hasCompany: boolean }) {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            {/* Guards: the session decides which part of the app exists at all. */}
            <Stack screenOptions={{ headerShown: false, animation: 'fade_from_bottom', contentStyle: { backgroundColor: 'transparent' } }}>
              <Stack.Protected guard={signedIn}>
                <Stack.Screen name="(app)" options={{ animation: 'fade' }} />
              </Stack.Protected>
              <Stack.Protected guard={!signedIn && hasCompany}>
                <Stack.Screen name="login" options={{ animation: 'slide_from_right' }} />
              </Stack.Protected>
              <Stack.Protected guard={!signedIn}>
                <Stack.Screen name="select-company" options={{ animation: 'fade' }} />
              </Stack.Protected>
            </Stack>
            <OfflineBanner />
          </ThemeProvider>
        </QueryClientProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
