import { Tabs } from 'expo-router/js-tabs';
import { TabBar } from '@/components/TabBar';
import { useCan, useFeature, useSession } from '@/state/session';

const ADMIN_PERMS = ['users.read', 'employees.read', 'company.features.update', 'companies.read_all', 'audit.read'];

export default function TabsLayout() {
  const can = useCan();
  const wishlist = useFeature('wishlist') && can('wishlist.use');
  const reports = useFeature('reports') && can('reports.read');
  const manage = ADMIN_PERMS.some(can);
  const itemsLabel = useSession((s) => s.session?.company.itemLabel.plural ?? 'Items');

  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, animation: 'shift' }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="items" options={{ title: itemsLabel }} />
      {/* Feature tabs exist only for companies that have the feature switched on. */}
      <Tabs.Screen name="wishlist" options={{ title: 'Wishlist', href: wishlist ? undefined : null }} />
      <Tabs.Screen name="reports" options={{ title: 'Reports', href: reports ? undefined : null }} />
      <Tabs.Screen name="manage" options={{ title: 'Manage', href: manage ? undefined : null }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
