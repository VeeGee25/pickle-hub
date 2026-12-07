import { View } from 'react-native';
import { cn } from '@/lib/cn';
import { Text } from './Text';

type Tone = 'neutral' | 'primary' | 'accent' | 'success' | 'warning' | 'danger';

const toneClasses: Record<Tone, { bg: string; text: string }> = {
  neutral: { bg: 'bg-surface-muted', text: 'text-text' },
  primary: { bg: 'bg-primary', text: 'text-primary-foreground' },
  accent: { bg: 'bg-accent', text: 'text-accent-foreground' },
  success: { bg: 'bg-success/15', text: 'text-success' },
  warning: { bg: 'bg-warning/15', text: 'text-warning' },
  danger: { bg: 'bg-danger/15', text: 'text-danger' },
};

export function Badge({ label, tone = 'neutral', className }: { label: string; tone?: Tone; className?: string }) {
  const t = toneClasses[tone];
  return (
    <View className={cn('self-start rounded-full px-2.5 py-1', t.bg, className)}>
      <Text variant="caption" weight="semibold" className={t.text}>
        {label}
      </Text>
    </View>
  );
}
