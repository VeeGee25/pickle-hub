import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router } from 'expo-router';
import { ChipSelect } from '@/components/form/ChipSelect';
import { SwitchRow } from '@/components/form/SwitchRow';
import { ErrorState, Input, Text } from '@/components/ui';
import { useCategoryAttributes } from '@/features/listings/hooks';
import type { CategoryAttribute } from '@/features/listings/types';
import { StepScreen } from '@/features/sell/components/StepScreen';
import { useListingDraftStore, type AttributeValue } from '@/features/sell/draftStore';

/** Client-side mirror of validate_listing_attributes(); the database remains authoritative. */
function validate(defs: CategoryAttribute[], values: Record<string, AttributeValue>): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const def of defs) {
    const v = values[def.key];
    if (v === undefined || v === '') {
      if (def.is_required) errors[def.key] = `${def.label} is required`;
      continue;
    }
    if (def.type === 'number') {
      if (typeof v !== 'number' || Number.isNaN(v)) errors[def.key] = 'Enter a number';
      else if ((def.min_value != null && v < def.min_value) || (def.max_value != null && v > def.max_value))
        errors[def.key] = `Enter a value from ${def.min_value} to ${def.max_value}`;
    }
  }
  return errors;
}

export default function SpecsStep() {
  const categoryId = useListingDraftStore((s) => s.categoryId);
  const values = useListingDraftStore((s) => s.attributes);
  const update = useListingDraftStore((s) => s.update);
  const defs = useCategoryAttributes(categoryId);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Raw text for number inputs so users can type "7." mid-entry.
  const [numberText, setNumberText] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      Object.entries(values)
        .filter(([, v]) => typeof v === 'number')
        .map(([k, v]) => [k, String(v)]),
    ),
  );

  const hasNoSpecs = defs.isSuccess && defs.data.length === 0;
  useEffect(() => {
    // Nothing to fill in for this category: skip straight to pricing.
    if (hasNoSpecs) router.replace('/listing-form/pricing');
  }, [hasNoSpecs]);

  const set = (key: string, value: AttributeValue | undefined) => {
    const next = { ...useListingDraftStore.getState().attributes };
    if (value === undefined || value === '') delete next[key];
    else next[key] = value;
    update({ attributes: next });
  };

  const next = () => {
    const e = validate(defs.data ?? [], values);
    setErrors(e);
    if (Object.keys(e).length === 0) router.push('/listing-form/pricing');
  };

  return (
    <StepScreen
      step={3}
      title="Specifications"
      subtitle="Buyers filter by these. Fill in what you know."
      onNext={next}
      nextDisabled={!defs.isSuccess}
    >
      {defs.isPending ? <ActivityIndicator /> : null}
      {defs.isError ? <ErrorState onRetry={() => void defs.refetch()} /> : null}
      {(defs.data ?? []).map((def) => {
        const label = def.unit ? `${def.label} (${def.unit})` : def.label;
        const value = values[def.key];
        switch (def.type) {
          case 'select':
            return (
              <ChipSelect
                key={def.id}
                label={label}
                required={def.is_required}
                options={(def.options as string[]).map((o) => ({ value: o, label: o }))}
                value={typeof value === 'string' ? value : null}
                onChange={(v) => set(def.key, v === value ? undefined : (v as string))}
                error={errors[def.key]}
              />
            );
          case 'boolean':
            return (
              <View key={def.id} className="gap-1">
                <SwitchRow label={label} value={value === true} onChange={(on) => set(def.key, on)} />
              </View>
            );
          case 'number':
            return (
              <Input
                key={def.id}
                label={def.is_required ? `${label} *` : label}
                keyboardType="decimal-pad"
                value={numberText[def.key] ?? ''}
                onChangeText={(t) => {
                  const clean = t.replace(/[^0-9.]/g, '');
                  setNumberText((s) => ({ ...s, [def.key]: clean }));
                  set(def.key, clean === '' ? undefined : Number(clean));
                }}
                error={errors[def.key]}
              />
            );
          default:
            return (
              <Input
                key={def.id}
                label={def.is_required ? `${label} *` : label}
                value={typeof value === 'string' ? value : ''}
                onChangeText={(t) => set(def.key, t.trim() === '' ? undefined : t)}
                maxLength={100}
                error={errors[def.key]}
              />
            );
        }
      })}
      {defs.isSuccess && defs.data.length > 0 ? (
        <Text variant="caption" tone="muted">
          * Required
        </Text>
      ) : null}
    </StepScreen>
  );
}
