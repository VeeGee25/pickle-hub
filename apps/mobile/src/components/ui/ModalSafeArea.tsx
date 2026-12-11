import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

interface ModalSafeAreaProps {
  children: ReactNode;
  className?: string;
}

/** Android only: whether the on-screen keyboard is open. */
function useAndroidKeyboardOpen() {
  const [open, setOpen] = useState(() => Platform.OS === 'android' && Keyboard.isVisible());
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

/**
 * Safe-area wrapper for content inside a React Native `Modal`.
 *
 * On Android (edge-to-edge) the modal window draws under the status and
 * navigation bars, but a native SafeAreaView inside it does not receive the
 * navigation-bar inset, so bottom-pinned buttons end up cut off. There we pad
 * with the app window's insets from context instead. On iOS page sheets the
 * native view measures correctly (no top inset under the sheet), so keep it.
 *
 * While the keyboard is open on Android the modal window is already resized to
 * end above it, but the app window's bottom inset then includes the keyboard
 * height too. Padding by it would push the content up a second time and hide
 * bottom buttons (e.g. "Send offer"), so the bottom padding is dropped then.
 */
export function ModalSafeArea({ children, className }: ModalSafeAreaProps) {
  const insets = useSafeAreaInsets();
  const keyboardOpen = useAndroidKeyboardOpen();
  if (Platform.OS === 'ios') {
    return (
      <SafeAreaView className={className} edges={['top', 'bottom']}>
        {children}
      </SafeAreaView>
    );
  }
  // A Modal is a separate native window on Android, so gestures (e.g. BouncyScrollView's pull) need
  // their own gesture-handler root inside it.
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View className={className} style={{ paddingTop: insets.top, paddingBottom: keyboardOpen ? 0 : insets.bottom }}>
        {children}
      </View>
    </GestureHandlerRootView>
  );
}
