import { Pressable } from 'react-native';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

interface ChipProps {
  label: string;
  selected?: boolean;
  icon?: IconName;
  onPress?: () => void;
}

export function Chip({ label, selected = false, icon, onPress }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      hitSlop={4}
      className={cn(
        'h-9 flex-row items-center gap-1.5 rounded-full border px-3.5 active:opacity-80',
        selected ? 'border-primary bg-primary' : 'border-border bg-surface',
      )}
    >
      {icon ? <Icon name={icon} size={16} color={selected ? 'primary-foreground' : 'text'} /> : null}
      <Text variant="label" className={selected ? 'text-primary-foreground' : 'text-text'}>
        {label}
      </Text>
    </Pressable>
  );
}
