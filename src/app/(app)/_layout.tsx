import { Stack } from 'expo-router';
import { useSession } from '@/state/session';

export default function AppLayout() {
  // On sign-out / switch the session is cleared before the route guard redirects:
  // render nothing so no screen can show (or crash on) the old company's data.
  const signedIn = useSession((s) => Boolean(s.session));
  if (!signedIn) return null;
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="items/new" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="items/[id]" />
    </Stack>
  );
}
