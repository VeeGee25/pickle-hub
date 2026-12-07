import { View } from 'react-native';
import { Chip, Text } from '@/components/ui';

interface ChipSelectProps<T extends string> {
  label?: string;
  options: readonly { value: T; label: string }[];
  /** Single value, or array when `multiple`. */
  value: T | T[] | null;
  onChange: (value: T | T[]) => void;
  multiple?: boolean;
  error?: string;
  required?: boolean;
}

export function ChipSelect<T extends string>({
  label,
  options,
  value,
  onChange,
  multiple = false,
  error,
  required,
}: ChipSelectProps<T>) {
  const selected = new Set(Array.isArray(value) ? value : value ? [value] : []);

  const toggle = (v: T) => {
    if (!multiple) return onChange(v);
    const next = new Set(selected);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    onChange(options.map((o) => o.value).filter((o) => next.has(o)));
  };

  return (
    <View className="gap-2" accessibilityRole={multiple ? undefined : 'radiogroup'}>
      {label ? (
        <Text variant="label">
          {label}
          {required ? <Text tone="danger"> *</Text> : null}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        {options.map((o) => (
          <Chip key={o.value} label={o.label} selected={selected.has(o.value)} onPress={() => toggle(o.value)} />
        ))}
      </View>
      {error ? (
        <Text variant="caption" tone="danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
