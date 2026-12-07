import { View } from 'react-native';
import { Text } from '@/components/ui';
import type { CategoryAttribute } from '../types';

function formatValue(def: CategoryAttribute, value: unknown): string {
  if (def.type === 'boolean') return value ? 'Yes' : 'No';
  return def.unit ? `${String(value)} ${def.unit}` : String(value);
}

/** Renders category-specific specifications in their configured order. */
export function SpecList({
  defs,
  values,
  extra,
}: {
  defs: CategoryAttribute[];
  values: Record<string, unknown>;
  extra?: [string, string][];
}) {
  const rows: [string, string][] = [
    ...(extra ?? []),
    ...defs
      .filter((d) => values[d.key] !== undefined && values[d.key] !== '')
      .map((d) => [d.label, formatValue(d, values[d.key])] as [string, string]),
  ];
  if (rows.length === 0) return null;
  return (
    <View className="overflow-hidden rounded-lg border border-border">
      {rows.map(([label, value], i) => (
        <View key={label} className={`flex-row px-4 py-3 ${i % 2 === 0 ? 'bg-surface' : 'bg-surface-muted'}`}>
          <Text tone="muted" className="w-2/5">
            {label}
          </Text>
          <Text weight="medium" className="flex-1">
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}
