import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, View } from 'react-native';
import { BouncyScrollView } from './BouncyScrollView';
import { Icon } from './Icon';
import { ModalSafeArea } from './ModalSafeArea';
import { Text } from './Text';

interface SheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Pinned below the scrolling content (primary actions). */
  footer?: ReactNode;
}

/**
 * Page-sheet modal. Content is mounted only while visible, so form state
 * inside starts fresh every time it opens.
 */
export function Sheet({ visible, title, onClose, children, footer }: SheetProps) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {visible ? (
        <ModalSafeArea className="flex-1 bg-background">
          <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View className="flex-row items-center gap-3 px-5 py-3">
              <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={onClose}>
                <Icon name="close" size={26} />
              </Pressable>
              <Text variant="heading" className="flex-1">
                {title}
              </Text>
            </View>
            <BouncyScrollView contentContainerClassName="gap-5 px-5 pb-6" keyboardShouldPersistTaps="handled">
              {children}
            </BouncyScrollView>
            {footer ? <View className="gap-3 px-5 pb-4 pt-2">{footer}</View> : null}
          </KeyboardAvoidingView>
        </ModalSafeArea>
      ) : null}
    </Modal>
  );
}
