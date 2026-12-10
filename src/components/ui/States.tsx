import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { ApiError } from '@/lib/api';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from './Button';
import { T } from './Text';

type StateProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message?: string;
  action?: { title: string; onPress: () => void; icon?: keyof typeof Ionicons.glyphMap };
  compact?: boolean;
};

function StateView({ icon, title, message, action, compact, tint }: StateProps & { tint: string; }) {
  const t = useTheme();
  return (
    <Animated.View entering={FadeIn.duration(250)} style={[styles.wrap, compact && { paddingVertical: 28 }]}>
      <View style={[styles.badge, { backgroundColor: tint }]}>
        <Ionicons name={icon} size={30} color={t.colors.primaryInk} />
      </View>
      <T variant="heading" align="center">
        {title}
      </T>
      {message && (
        <T variant="body" tone="muted" align="center" style={{ maxWidth: 300 }}>
          {message}
        </T>
      )}
      {action && <Button title={action.title} icon={action.icon} onPress={action.onPress} variant="secondary" style={{ marginTop: 8 }} />}
    </Animated.View>
  );
}

export function EmptyState(props: StateProps) {
  const t = useTheme();
  return <StateView {...props} tint={t.colors.primarySoft} />;
}

export function ErrorState({ error, onRetry, compact }: { error: unknown; onRetry?: () => void; compact?: boolean }) {
  const t = useTheme();
  const e = error instanceof ApiError ? error : null;
  const offline = e?.isNetwork;
  return (
    <StateView
      compact={compact}
      tint={offline ? t.colors.warningSoft : t.colors.dangerSoft}
      icon={offline ? 'cloud-offline-outline' : e?.status === 403 ? 'lock-closed-outline' : 'alert-circle-outline'}
      title={offline ? "You're offline" : e?.status === 403 ? 'No access' : "Couldn't load this"}
      message={e?.message ?? 'Something went wrong. Please try again.'}
      action={onRetry && e?.status !== 403 ? { title: 'Try again', onPress: onRetry, icon: 'refresh' } : undefined}
    />
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', paddingVertical: 56, paddingHorizontal: 24, gap: 10 },
  badge: { width: 72, height: 72, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
});
