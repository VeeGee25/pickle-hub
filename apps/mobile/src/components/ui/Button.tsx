import { ActivityIndicator, Pressable, View, type PressableProps } from 'react-native';
import * as Haptics from 'expo-haptics';
import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';
import type { ColorName } from '@/theme/tokens';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

// `inverse` sits on a primary-coloured surface (for example a primary Card) and always contrasts with it.
type Variant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger' | 'inverse';
type Size = 'sm' | 'md' | 'lg';

const containerClasses: Record<Variant, string> = {
  primary: 'bg-primary',
  accent: 'bg-accent',
  secondary: 'bg-surface border border-border',
  ghost: 'bg-transparent',
  danger: 'bg-danger',
  inverse: 'bg-primary-foreground',
};
const foreground: Record<Variant, ColorName> = {
  primary: 'primary-foreground',
  accent: 'accent-foreground',
  secondary: 'text',
  ghost: 'primary',
  danger: 'primary-foreground',
  inverse: 'primary',
};
const sizeClasses: Record<Size, string> = {
  sm: 'h-9 px-3 rounded-md',
  md: 'h-12 px-4 rounded-lg',
  lg: 'h-14 px-6 rounded-lg',
};

export interface ButtonProps extends Omit<PressableProps, 'children'> {
  title: string;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: IconName;
  fullWidth?: boolean;
  /** Where a non-full-width button sits in its column. */
  align?: 'start' | 'center';
  className?: string;
}

export function Button({
  title,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  icon,
  fullWidth = true,
  align = 'start',
  className,
  onPress,
  ...props
}: ButtonProps) {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;
  const fg = foreground[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      // Small buttons are 36pt tall; extend the touch area to 44pt.
      hitSlop={size === 'sm' ? 4 : undefined}
      onPress={(e) => {
        void Haptics.selectionAsync();
        onPress?.(e);
      }}
      className={cn(
        'flex-row items-center justify-center active:opacity-80',
        containerClasses[variant],
        sizeClasses[size],
        fullWidth ? 'w-full' : align === 'center' ? 'self-center' : 'self-start',
        isDisabled && 'opacity-50',
        className,
      )}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={colors[fg]} />
      ) : (
        <View className="flex-row items-center gap-2">
          {icon ? <Icon name={icon} size={size === 'sm' ? 16 : 20} color={fg} /> : null}
          <Text variant={size === 'sm' ? 'label' : 'body'} weight="semibold" style={{ color: colors[fg] }}>
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
