import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar, Badge } from '@/components/ui/Bits';
import { PressableScale } from '@/components/ui/Pressable';
import { T } from '@/components/ui/Text';
import { categoryIcon, money, relativeDue, STATUS_LABEL, statusTone } from '@/lib/format';
import type { Item } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  item: Item;
  mode: 'tasks' | 'catalog';
  pricing: boolean;
  wishlist: boolean;
  onPress: (item: Item) => void;
  onToggleWishlist?: (item: Item) => void;
};

/** One card, three personalities: product (pricing), task (assignment) or course (attributes). */
export const ItemCard = memo(function ItemCard({ item, mode, pricing, wishlist, onPress, onToggleWishlist }: Props) {
  const t = useTheme();
  const pending = item.id.startsWith('temp-');
  const due = mode === 'tasks' ? relativeDue(item.dueDate) : null;
  const a = item.attributes;

  return (
    <PressableScale
      onPress={() => !pending && onPress(item)}
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={item.title}
      style={[styles.card, { backgroundColor: t.colors.card, opacity: pending ? 0.6 : 1 }, t.shadow.card]}>
      <View style={[styles.thumb, { backgroundColor: t.colors.primarySoft }]}>
        <Ionicons name={categoryIcon(item.category?.name) as never} size={24} color={t.colors.primaryInk} />
      </View>

      <View style={{ flex: 1, gap: 4 }}>
        <View style={styles.titleRow}>
          <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
            {item.title}
          </T>
          {wishlist && onToggleWishlist && (
            <PressableScale
              haptic
              hitSlop={10}
              onPress={() => onToggleWishlist(item)}
              accessibilityRole="button"
              accessibilityLabel={item.wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}>
              <Ionicons name={item.wishlisted ? 'heart' : 'heart-outline'} size={21} color={item.wishlisted ? t.colors.accent : t.colors.textSubtle} />
            </PressableScale>
          )}
        </View>

        <T variant="caption" tone="subtle" numberOfLines={1}>
          {item.category?.name ?? 'General'}
          {mode === 'catalog' && a.level ? ` · ${a.level}` : ''}
          {mode === 'catalog' && a.hours ? ` · ${a.hours}h` : ''}
        </T>

        <View style={styles.metaRow}>
          {mode === 'tasks' ? (
            <>
              <Badge label={STATUS_LABEL[item.status] ?? item.status} tone={statusTone(item.status)} />
              {item.priority === 'high' && <Badge label="High" tone="danger" icon="flame" />}
              {due && item.status !== 'done' && <Badge label={due.label} tone={due.tone} />}
              <View style={{ flex: 1 }} />
              {item.assignee && <Avatar name={item.assignee.name} size={26} />}
            </>
          ) : pricing ? (
            <>
              <T variant="subheading" tone="primary">
                {money(item.price)}
              </T>
              <View style={{ flex: 1 }} />
              {item.stock === 0 ? (
                <Badge label="Out of stock" tone="danger" />
              ) : item.stock !== null && item.stock < 10 ? (
                <Badge label={`Only ${item.stock} left`} tone="warning" />
              ) : (
                <Badge label="In stock" tone="success" />
              )}
            </>
          ) : (
            <>
              <Badge label={STATUS_LABEL[item.status] ?? item.status} tone={statusTone(item.status)} />
              {typeof a.rating === 'number' && a.rating > 0 && <Badge label={`★ ${a.rating}`} tone="secondary" />}
              <View style={{ flex: 1 }} />
              {typeof a.enrolled === 'number' && (
                <T variant="caption" tone="muted">
                  {a.enrolled} enrolled
                </T>
              )}
            </>
          )}
        </View>
      </View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: 14, padding: 14, borderRadius: 22 },
  thumb: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' },
});
