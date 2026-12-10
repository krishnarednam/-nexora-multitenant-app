import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from './Button';
import { T } from './Text';

/** Bottom-sheet form used by every admin "create" flow. */
export function Sheet({
  visible, title, subtitle, onClose, onSubmit, submitLabel = 'Save', busy, error, children,
}: {
  visible: boolean; title: string; subtitle?: string; onClose: () => void; onSubmit: () => void; submitLabel?: string;
  busy?: boolean; error?: string; children: React.ReactNode;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View entering={FadeIn.duration(150)} style={[styles.backdrop, { backgroundColor: t.colors.overlay }]}>
        <KeyboardAvoidingView behavior="padding" style={{ maxHeight: '92%' }}>
          <Animated.View entering={SlideInDown.springify().damping(18)} style={[styles.sheet, { backgroundColor: t.colors.bg, paddingBottom: insets.bottom + 16 }]}>
            <View style={[styles.handle, { backgroundColor: t.colors.border }]} />
            <T variant="title">{title}</T>
            {subtitle && (
              <T variant="body" tone="muted" style={{ marginTop: 2 }}>
                {subtitle}
              </T>
            )}
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingTop: 18, paddingBottom: 8 }} style={{ flexGrow: 0 }}>
              {children}
              {error && (
                <T variant="caption" tone="danger">
                  {error}
                </T>
              )}
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <Button title="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} full />
              <Button title={submitLabel} onPress={onSubmit} loading={busy} style={{ flex: 1.4 }} full />
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 22, paddingTop: 10 },
  handle: { alignSelf: 'center', width: 42, height: 5, borderRadius: 3, marginBottom: 14 },
});
