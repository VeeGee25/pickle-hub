import { forwardRef, useState } from 'react';
import { Pressable, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';
import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: IconName;
  /** Shows a visibility toggle for password fields. */
  secureToggle?: boolean;
  containerClassName?: string;
}

export const Input = forwardRef<TextInputInstance, InputProps>(function Input(
  {
    label,
    error,
    hint,
    leftIcon,
    secureToggle,
    secureTextEntry,
    containerClassName,
    className,
    editable = true,
    onFocus,
    onBlur,
    ...props
  },
  ref,
) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(secureTextEntry ?? false);

  return (
    <View className={cn('w-full gap-1.5', containerClassName)}>
      {label ? (
        <Text variant="label" tone="default">
          {label}
        </Text>
      ) : null}
      <View
        className={cn(
          'min-h-12 flex-row items-center rounded-lg border bg-surface px-3',
          error ? 'border-danger' : focused ? 'border-primary' : 'border-border-strong',
          !editable && 'opacity-60',
        )}
      >
        {leftIcon ? (
          <View className="mr-2">
            <Icon name={leftIcon} size={20} color="text-muted" />
          </View>
        ) : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          placeholderTextColor={colors['text-muted']}
          selectionColor={colors.primary}
          secureTextEntry={hidden}
          editable={editable}
          maxFontSizeMultiplier={1.6}
          {...props}
          // flex-1 is always kept: without it the field collapses to ~0 width
          // in the row when it is empty and has no placeholder, so it can't be tapped.
          className={cn('flex-1 py-3 font-sans text-base text-text', className)}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
        />
        {secureToggle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            hitSlop={12}
            onPress={() => setHidden((h) => !h)}
          >
            <Icon name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color="text-muted" />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
});
