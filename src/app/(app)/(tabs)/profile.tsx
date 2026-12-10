import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CompanyLogo } from '@/components/brand/Logos';
import { Avatar, Badge, Card, Divider, ListRow } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/Screen';
import { T } from '@/components/ui/Text';
import { TAB_BAR_SPACE } from '@/lib/format';
import { useSession } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';

const FEATURE_NAMES: Record<string, string> = {
  wishlist: 'Wishlist', item_pricing: 'Pricing & stock', task_assignment: 'Task assignment', reports: 'Reports',
};

export default function Profile() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const session = useSession((s) => s.session)!;
  const signOut = useSession((s) => s.signOut);
  const switchCompany = useSession((s) => s.switchCompany);
  const [confirm, setConfirm] = useState<'switch' | 'signout' | null>(null);
  const [busy, setBusy] = useState(false);
  const { user, company, features } = session;

  const run = async () => {
    setBusy(true);
    try {
      if (confirm === 'switch') await switchCompany();
      else await signOut();
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + 10 }}>
        <PageHeader overline="Account" title="Profile" />
        <View style={{ paddingHorizontal: 20, gap: 16 }}>
          <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
            <Avatar name={user.name} size={76} />
            <T variant="title" style={{ marginTop: 12 }}>
              {user.name}
            </T>
            <T variant="body" tone="muted">
              {user.email}
            </T>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
              <Badge label={user.roleName} tone="primary" icon="shield-checkmark" />
              {user.title && <Badge label={user.title} />}
              {user.department && <Badge label={user.department} tone="secondary" />}
            </View>
          </Card>

          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <CompanyLogo company={company} size={52} />
              <View style={{ flex: 1 }}>
                <T variant="overline" tone="subtle">
                  {user.kind === 'platform_admin' ? 'Viewing company' : 'Your company'}
                </T>
                <T variant="subheading">{company.name}</T>
                <T variant="caption" tone="muted">
                  {company.industry} · Code {company.code}
                </T>
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 14 }}>
              {Object.entries(features).map(([k, on]) => (
                <Badge key={k} label={FEATURE_NAMES[k] ?? k} tone={on ? 'success' : 'neutral'} icon={on ? 'checkmark-circle' : 'close-circle'} />
              ))}
            </View>
          </Card>

          <Card style={{ paddingVertical: 4 }}>
            <ListRow icon="swap-horizontal" title="Switch company" subtitle="Signs you out and clears this company's data from the device" onPress={() => setConfirm('switch')} />
            <Divider />
            <ListRow icon="log-out-outline" title="Sign out" subtitle={`Stay on ${company.name}, sign in again later`} onPress={() => setConfirm('signout')} danger />
          </Card>

          {company.supportEmail && (
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons name="help-buoy-outline" size={20} color={t.colors.primaryInk} />
              <T variant="caption" tone="muted" style={{ flex: 1 }}>
                Need help? Contact {company.supportEmail}
              </T>
            </Card>
          )}

          <T variant="caption" tone="subtle" align="center">
            Nexora {Constants.expoConfig?.version ?? ''} · Multi-company platform
          </T>
        </View>
      </ScrollView>

      <Modal visible={confirm !== null} transparent animationType="none" onRequestClose={() => setConfirm(null)} statusBarTranslucent>
        <Animated.View entering={FadeIn.duration(150)} style={[styles.backdrop, { backgroundColor: t.colors.overlay }]}>
          <Animated.View entering={SlideInDown.springify().damping(18)} style={[styles.sheet, { backgroundColor: t.colors.card, paddingBottom: insets.bottom + 20 }]}>
            <View style={[styles.sheetIcon, { backgroundColor: confirm === 'switch' ? t.colors.primarySoft : t.colors.dangerSoft }]}>
              <Ionicons name={confirm === 'switch' ? 'swap-horizontal' : 'log-out-outline'} size={28} color={confirm === 'switch' ? t.colors.primaryInk : t.colors.danger} />
            </View>
            <T variant="title" align="center">
              {confirm === 'switch' ? 'Switch company?' : 'Sign out?'}
            </T>
            <T variant="body" tone="muted" align="center" style={{ marginTop: 6 }}>
              {confirm === 'switch'
                ? `You'll be signed out of ${company.name}. Its data, session and cached logos are removed from this device before you choose another company.`
                : `You'll need to sign in again to use ${company.name}.`}
            </T>
            <View style={{ gap: 10, marginTop: 22, alignSelf: 'stretch' }}>
              <Button title={confirm === 'switch' ? 'Sign out & switch' : 'Sign out'} variant={confirm === 'switch' ? 'primary' : 'danger'} size="lg" full loading={busy} onPress={run} />
              <Button title="Cancel" variant="ghost" full onPress={() => setConfirm(null)} disabled={busy} />
            </View>
          </Animated.View>
        </Animated.View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, alignItems: 'center' },
  sheetIcon: { width: 64, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
});
