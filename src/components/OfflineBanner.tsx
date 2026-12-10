import { Ionicons } from '@expo/vector-icons';
import { useNetworkState } from 'expo-network';
import { StyleSheet, View } from 'react-native';
import Animated, { SlideInUp, SlideOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { T } from '@/components/ui/Text';
import { useSession } from '@/state/session';

/** Non-blocking notice: cached data stays usable while offline. */
export function OfflineBanner() {
  const insets = useSafeAreaInsets();
  const net = useNetworkState();
  const apiOffline = useSession((s) => s.offline);
  const offline = net.isConnected === false || net.isInternetReachable === false || apiOffline;
  if (!offline) return null;
  return (
    <Animated.View entering={SlideInUp} exiting={SlideOutUp} pointerEvents="none" style={[styles.wrap, { top: insets.top + 6 }]}>
      <View style={styles.pill}>
        <Ionicons name="cloud-offline-outline" size={15} color="#FFFFFF" />
        <T variant="label" color="#FFFFFF">
          Offline — showing saved data
        </T>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pill: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: 'rgba(20,22,28,0.92)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
});
