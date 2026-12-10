import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chips, Segmented } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/Screen';
import { T } from '@/components/ui/Text';
import { ApiError } from '@/lib/api';
import { STATUS_LABEL } from '@/lib/format';
import { useCreateItem, useItemMeta, type ItemInput } from '@/lib/hooks';
import { useCan, useFeature, useSession } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';

const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

export default function NewItem() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const company = useSession((s) => s.session?.company)!;
  const can = useCan();
  const tasks = useFeature('task_assignment');
  const pricing = useFeature('item_pricing');
  const meta = useItemMeta();
  const create = useCreateItem();
  const courses = company.itemLabel.singular.toLowerCase() === 'course';

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [due, setDue] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [level, setLevel] = useState('Beginner');
  const [hours, setHours] = useState('');
  const [status, setStatus] = useState<string>(tasks ? 'todo' : 'active');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const e: Record<string, string> = {};
    if (title.trim().length < 2) e.title = 'At least 2 characters.';
    if (pricing && price && Number.isNaN(Number(price))) e.price = 'Enter a number.';
    if (pricing && stock && !/^\d+$/.test(stock)) e.stock = 'Whole number.';
    if (tasks && due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) e.dueDate = 'Use YYYY-MM-DD.';
    if (courses && hours && Number.isNaN(Number(hours))) e.hours = 'Enter a number.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = () => {
    if (!validate()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
      return;
    }
    const input: ItemInput = {
      title: title.trim(),
      description: description.trim() || null,
      categoryId: categoryId || null,
      status,
    };
    if (pricing) {
      input.price = price ? Number(price) : null;
      input.stock = stock ? Number(stock) : null;
    }
    if (tasks) {
      input.priority = priority;
      input.dueDate = due || null;
      if (can('items.assign')) input.assigneeId = assigneeId || null;
    }
    if (courses) input.attributes = { level, hours: hours ? Number(hours) : 0, enrolled: 0, rating: 0 };

    // Optimistic: the item shows in the list right away; we return immediately.
    create.mutate(input, {
      onSuccess: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined),
      onError: (e) => Alert.alert(`Couldn't save ${company.itemLabel.singular.toLowerCase()}`, e instanceof ApiError ? e.message : 'Please try again.'),
    });
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <StatusBar style="dark" />
      <KeyboardAwareScrollView bottomOffset={90} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 140 }}>
        <PageHeader back overline={company.name} title={`New ${company.itemLabel.singular.toLowerCase()}`} subtitle={`Saved for ${company.name} only.`} />

        <View style={{ paddingHorizontal: 20, gap: 18 }}>
          <Input label="Title" placeholder={`Name this ${company.itemLabel.singular.toLowerCase()}`} value={title} onChangeText={setTitle} error={errors.title} autoFocus maxLength={120} />
          <Input label="Description" placeholder="Add a few details (optional)" value={description} onChangeText={setDescription} multiline maxLength={2000} />

          {meta.data && meta.data.categories.length > 0 && (
            <View style={{ gap: 8 }}>
              <T variant="label" tone="muted">
                Category
              </T>
              <Chips
                style={{ paddingHorizontal: 0 }}
                options={[{ value: '', label: 'None' }, ...meta.data.categories.map((c) => ({ value: c.id, label: c.name }))]}
                value={categoryId}
                onChange={setCategoryId}
              />
            </View>
          )}

          {pricing && (
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Input label="Price (USD)" placeholder="0.00" keyboardType="decimal-pad" value={price} onChangeText={setPrice} error={errors.price} />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Stock" placeholder="0" keyboardType="number-pad" value={stock} onChangeText={setStock} error={errors.stock} />
              </View>
            </View>
          )}

          {tasks && (
            <>
              <View style={{ gap: 8 }}>
                <T variant="label" tone="muted">
                  Priority
                </T>
                <Segmented
                  options={[{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }]}
                  value={priority}
                  onChange={setPriority}
                />
              </View>
              <Input label="Due date" placeholder="YYYY-MM-DD" icon="calendar-outline" value={due} onChangeText={setDue} error={errors.dueDate} keyboardType="numbers-and-punctuation" maxLength={10} />
              {can('items.assign') && meta.data && meta.data.assignees.length > 0 && (
                <View style={{ gap: 8 }}>
                  <T variant="label" tone="muted">
                    Assign to
                  </T>
                  <Chips
                    style={{ paddingHorizontal: 0 }}
                    options={[{ value: '', label: 'Unassigned' }, ...meta.data.assignees.map((a) => ({ value: a.id, label: a.name }))]}
                    value={assigneeId}
                    onChange={setAssigneeId}
                  />
                </View>
              )}
            </>
          )}

          {courses && (
            <>
              <View style={{ gap: 8 }}>
                <T variant="label" tone="muted">
                  Level
                </T>
                <Segmented options={LEVELS.map((l) => ({ value: l, label: l }))} value={level} onChange={setLevel} />
              </View>
              <Input label="Duration (hours)" placeholder="e.g. 8" keyboardType="decimal-pad" value={hours} onChangeText={setHours} error={errors.hours} />
            </>
          )}

          {meta.data && (
            <View style={{ gap: 8 }}>
              <T variant="label" tone="muted">
                Status
              </T>
              <Segmented options={meta.data.statuses.map((s) => ({ value: s, label: STATUS_LABEL[s] ?? s }))} value={status} onChange={setStatus} />
            </View>
          )}
        </View>
      </KeyboardAwareScrollView>

      <KeyboardStickyView offset={{ opened: insets.bottom }}>
        <View style={[styles.footer, { paddingBottom: insets.bottom + 12, backgroundColor: t.colors.bg, borderTopColor: t.colors.border }]}>
          <Button title={`Save ${company.itemLabel.singular.toLowerCase()}`} icon="checkmark" size="lg" full onPress={submit} />
        </View>
      </KeyboardStickyView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  footer: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
});
