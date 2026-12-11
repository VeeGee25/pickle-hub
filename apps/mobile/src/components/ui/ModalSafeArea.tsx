import type { ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

interface ModalSafeAreaProps {
  children: ReactNode;
  className?: string;
}

/**
 * Safe-area wrapper for content inside a React Native `Modal`.
 *
 * On Android (edge-to-edge) the modal window draws under the status and
 * navigation bars, but a native SafeAreaView inside it does not receive the
 * navigation-bar inset, so bottom-pinned buttons end up cut off. There we pad
 * with the app window's insets from context instead. On iOS page sheets the
 * native view measures correctly (no top inset under the sheet), so keep it.
 */
export function ModalSafeArea({ children, className }: ModalSafeAreaProps) {
  const insets = useSafeAreaInsets();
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
      <View className={className} style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
        {children}
      </View>
    </GestureHandlerRootView>
  );
}
