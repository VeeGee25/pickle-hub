import { View, type ViewProps } from 'react-native';
import { cn } from '@/lib/cn';

const variants = {
  default: 'border border-border bg-surface',
  muted: 'bg-surface-muted',
  primary: 'bg-primary',
  warning: 'border border-warning/40 bg-warning/10',
} as const;

export type CardVariant = keyof typeof variants;

/**
 * Pick colours with `variant`, not `className`: `cn` only joins strings, so a
 * conflicting `bg-*` in `className` would not reliably override the default.
 * Use `className` for layout and spacing.
 */
export function Card({
  variant = 'default',
  className,
  ...props
}: ViewProps & { className?: string; variant?: CardVariant }) {
  return <View className={cn('rounded-lg p-4', variants[variant], className)} {...props} />;
}
