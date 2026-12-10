import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, Badge, Card, Segmented } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/Pressable';
import { IconButton } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/States';
import { T } from '@/components/ui/Text';
import { ApiError } from '@/lib/api';
import { categoryIcon, money, relativeDue, shortDate, STATUS_LABEL, statusTone } from '@/lib/format';
import { useDeleteItem, useItem, useItemMeta, useToggleWishlist, useUpdateItem } from '@/lib/hooks';
import { useCan, useFeature, useSession } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';

export default function ItemDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const can = useCan();
  const user = useSession((s) => s.session?.user)!;
  const label = useSession((s) => s.session?.company.itemLabel)!;
  const tasks = useFeature('task_assignment');
  const pricing = useFeature('item_pricing');
  const wishlist = useFeature('wishlist') && can('wishlist.use');
  const q = useItem(id);
  const meta = useItemMeta();
  const update = useUpdateItem(id);
  const del = useDeleteItem();
  const toggle = useToggleWishlist();
  const [assignOpen, setAssignOpen] = useState(false);

  const item = q.data;
  const canEdit = item && (can('items.update.any') || (can('items.update.own') && (item.createdBy.id === user.id || item.assignee?.id === user.id)));

  const changeStatus = (status: string) => {
    if (!item || status === item.status) return;
    update.mutate(
      { status },
      { onError: (e) => Alert.alert('Could not update', e instanceof ApiError ? e.message : 'Please try again.') },
    );
  };

  const confirmDelete = () => {
    if (!item) return;
    Alert.alert(`Delete ${label.singular.toLowerCase()}?`, `"${item.title}" will be removed for everyone in your company.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          del.mutate(id, {
            onSuccess: () => {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
              router.back();
            },
            onError: (e) => Alert.alert('Could not delete', e instanceof ApiError ? e.message : 'Please try again.'),
          }),
      },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        <LinearGradient colors={[t.colors.heroFrom, t.brand.primary, t.colors.heroTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { paddingTop: insets.top + 8 }]}>
          <View style={[styles.orb, { backgroundColor: t.brand.secondary }]} />
          <View style={styles.topRow}>
            <IconButton icon="chevron-back" tone="glass" label="Go back" onPress={() => router.back()} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {wishlist && item && (
                <IconButton
                  icon={item.wishlisted ? 'heart' : 'heart-outline'}
                  tone="glass"
                  label={item.wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                  onPress={() => toggle.mutate({ id: item.id, on: !item.wishlisted })}
                />
              )}
              {can('items.delete') && item && <IconButton icon="trash-outline" tone="glass" label="Delete" onPress={confirmDelete} />}
            </View>
          </View>

          {item ? (
            <Animated.View entering={FadeInDown.duration(350)}>
              <View style={styles.heroIcon}>
                <Ionicons name={categoryIcon(item.category?.name) as never} size={30} color="#FFFFFF" />
              </View>
              <T variant="overline" color={t.colors.onPrimary} style={{ opacity: 0.75, marginTop: 16 }}>
                {item.category?.name ?? 'General'} · {label.singular}
              </T>
              <T variant="title" color={t.colors.onPrimary} style={{ marginTop: 4 }}>
                {item.title}
              </T>
              {pricing && (
                <T variant="display" color={t.colors.onPrimary} style={{ marginTop: 10 }}>
                  {money(item.price)}
                </T>
              )}
            </Animated.View>
          ) : q.isPending ? (
            <View style={{ gap: 10, marginTop: 20 }}>
              <Skeleton w={60} h={60} r={18} style={{ opacity: 0.4 }} />
              <Skeleton w="70%" h={24} style={{ opacity: 0.4 }} />
            </View>
          ) : null}
        </LinearGradient>

        {q.isError && !item ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !item ? (
          <View style={{ padding: 20, gap: 12 }}>
            <Skeleton h={120} r={20} />
            <Skeleton h={80} r={20} />
          </View>
        ) : (
          <View style={{ padding: 20, gap: 16, marginTop: -36 }}>
            {tasks && (
              <Card>
                <T variant="label" tone="muted" style={{ marginBottom: 10 }}>
                  Status
                </T>
                <Segmented
                  options={(meta.data?.statuses ?? ['todo', 'in_progress', 'done']).map((s) => ({ value: s, label: STATUS_LABEL[s] ?? s }))}
                  value={item.status}
                  onChange={changeStatus}
                  disabled={!canEdit || update.isPending}
                />
                {!canEdit && (
                  <T variant="caption" tone="subtle" style={{ marginTop: 8 }}>
                    Only the creator, the assignee or an admin can change the status.
                  </T>
                )}
              </Card>
            )}

            <Card style={{ gap: 14 }}>
              {!tasks && (
                <Row label="Status">
                  <Badge label={STATUS_LABEL[item.status] ?? item.status} tone={statusTone(item.status)} />
                </Row>
              )}
              {pricing && (
                <Row label="Stock">
                  <Badge
                    label={item.stock === 0 ? 'Out of stock' : `${item.stock ?? 0} available`}
                    tone={item.stock === 0 ? 'danger' : (item.stock ?? 0) < 10 ? 'warning' : 'success'}
                  />
                </Row>
              )}
              {tasks && (
                <>
                  <Row label="Priority">
                    <Badge label={item.priority ? item.priority[0].toUpperCase() + item.priority.slice(1) : 'None'} tone={item.priority === 'high' ? 'danger' : item.priority === 'medium' ? 'warning' : 'neutral'} />
                  </Row>
                  <Row label="Due">
                    <T variant="bodyStrong">{item.dueDate ? `${shortDate(item.dueDate)} · ${relativeDue(item.dueDate)?.label}` : 'No due date'}</T>
                  </Row>
                  <Row label="Assignee">
                    <PressableScale
                      disabled={!can('items.assign')}
                      onPress={() => setAssignOpen((o) => !o)}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
                      accessibilityRole="button"
                      accessibilityLabel="Change assignee">
                      {item.assignee ? <Avatar name={item.assignee.name} size={28} /> : null}
                      <T variant="bodyStrong">{item.assignee?.name ?? 'Unassigned'}</T>
                      {can('items.assign') && <Ionicons name={assignOpen ? 'chevron-up' : 'chevron-down'} size={16} color={t.colors.textSubtle} />}
                    </PressableScale>
                  </Row>
                  {assignOpen && (
                    <View style={{ gap: 6 }}>
                      {[{ id: '', name: 'Unassigned', title: null }, ...(meta.data?.assignees ?? [])].map((p) => (
                        <PressableScale
                          key={p.id || 'none'}
                          onPress={() => {
                            setAssignOpen(false);
                            update.mutate({ assigneeId: p.id || null });
                          }}
                          style={[styles.assignee, { backgroundColor: (item.assignee?.id ?? '') === p.id ? t.colors.primarySoft : 'transparent' }]}>
                          <Avatar name={p.name} size={30} />
                          <View style={{ flex: 1 }}>
                            <T variant="bodyStrong">{p.name}</T>
                            {p.title && (
                              <T variant="caption" tone="subtle">
                                {p.title}
                              </T>
                            )}
                          </View>
                          {(item.assignee?.id ?? '') === p.id && <Ionicons name="checkmark-circle" size={20} color={t.colors.primaryInk} />}
                        </PressableScale>
                      ))}
                    </View>
                  )}
                </>
              )}
              {Object.entries(item.attributes).map(([k, v]) => (
                <Row key={k} label={k[0].toUpperCase() + k.slice(1)}>
                  <T variant="bodyStrong">{k === 'rating' ? `★ ${v}` : k === 'hours' ? `${v} hours` : String(v)}</T>
                </Row>
              ))}
            </Card>

            {item.description ? (
              <Card>
                <T variant="label" tone="muted" style={{ marginBottom: 6 }}>
                  Description
                </T>
                <T variant="body">{item.description}</T>
              </Card>
            ) : null}

            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar name={item.createdBy.name || '?'} size={38} />
              <View style={{ flex: 1 }}>
                <T variant="caption" tone="subtle">
                  Created by
                </T>
                <T variant="bodyStrong">{item.createdBy.name || 'Unknown'}</T>
              </View>
              <T variant="caption" tone="subtle">
                {shortDate(item.createdAt)}
              </T>
            </Card>

            {wishlist && (
              <Button
                title={item.wishlisted ? 'Saved to wishlist' : 'Add to wishlist'}
                icon={item.wishlisted ? 'heart' : 'heart-outline'}
                variant={item.wishlisted ? 'secondary' : 'primary'}
                size="lg"
                full
                onPress={() => toggle.mutate({ id: item.id, on: !item.wishlisted })}
              />
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <T variant="body" tone="muted">
        {label}
      </T>
      <View style={{ flexShrink: 1, alignItems: 'flex-end' }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { paddingHorizontal: 20, paddingBottom: 60, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden' },
  orb: { position: 'absolute', width: 240, height: 240, borderRadius: 120, top: -80, right: -70, opacity: 0.22 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  heroIcon: { width: 62, height: 62, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  assignee: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 14 },
});
