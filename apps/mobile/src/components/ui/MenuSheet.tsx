import { Modal, Platform, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface MenuAction {
  label: string;
  icon: IconName;
  onPress: () => void;
  destructive?: boolean;
}

/** Bottom action menu (the "⋯" menu on chats, profiles and listings). */
export function MenuSheet({
  visible,
  onClose,
  actions,
}: {
  visible: boolean;
  onClose: () => void;
  actions: MenuAction[];
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 justify-end">
        {/* The backdrop is a sibling, not a parent: a tappable parent would make screen
            readers treat the whole sheet as one "Close menu" button and hide the actions. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close menu"
          onPress={onClose}
          className="absolute inset-0 bg-black/40"
        />
        <SafeAreaView edges={['bottom']} className="rounded-t-2xl bg-surface" accessibilityViewIsModal>
          <View className="py-2">
            {actions.map((a) => (
              <Pressable
                key={a.label}
                accessibilityRole="button"
                accessibilityLabel={a.label}
                onPress={() => {
                  onClose();
                  // iOS can't present another modal (e.g. a report sheet) until this one has closed.
                  setTimeout(a.onPress, Platform.OS === 'ios' ? 350 : 0);
                }}
                className="flex-row items-center gap-3 px-5 py-4 active:bg-surface-muted"
              >
                <Icon name={a.icon} size={22} color={a.destructive ? 'danger' : 'text'} />
                <Text tone={a.destructive ? 'danger' : 'default'}>{a.label}</Text>
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              className="mx-5 mt-1 items-center rounded-lg bg-surface-muted py-3"
            >
              <Text weight="semibold">Cancel</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
