import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, View, type ScrollViewProps } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { cn } from '@/lib/cn';
import { BouncyScrollView } from './BouncyScrollView';

interface ScreenProps {
  children: ReactNode;
  /** Wrap content in a ScrollView (forms, static pages). Lists should pass false and use FlashList. */
  scroll?: boolean;
  edges?: Edge[];
  className?: string;
  contentClassName?: string;
  keyboardAware?: boolean;
  refreshControl?: ScrollViewProps['refreshControl'];
}

export function Screen({
  children,
  scroll = false,
  edges = ['top', 'left', 'right'],
  className,
  contentClassName,
  keyboardAware = false,
  refreshControl,
}: ScreenProps) {
  const content = scroll ? (
    <BouncyScrollView
      className="flex-1"
      contentContainerClassName={cn('px-5 pb-10', contentClassName)}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}
    >
      {children}
    </BouncyScrollView>
  ) : (
    <View className={cn('flex-1', contentClassName)}>{children}</View>
  );

  return (
    <SafeAreaView edges={edges} className={cn('flex-1 bg-background', className)}>
      {keyboardAware ? (
        <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {content}
        </KeyboardAvoidingView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}
