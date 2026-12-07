import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { DELIVERY_OPTION_LABELS, DELIVERY_OPTIONS, listingPricingSchema, type DeliveryOption } from '@picklehub/shared';
import { ChipSelect } from '@/components/form/ChipSelect';
import { SwitchRow } from '@/components/form/SwitchRow';
import { Card, Icon, Input, Text } from '@/components/ui';
import { LocationPicker } from '@/features/profile/components/LocationPicker';
import { StepScreen } from '@/features/sell/components/StepScreen';
import { useListingDraftStore } from '@/features/sell/draftStore';

const DELIVERY = DELIVERY_OPTIONS.map((o) => ({ value: o, label: DELIVERY_OPTION_LABELS[o] }));
type Errors = Partial<Record<'price' | 'locationId' | 'deliveryOptions', string>>;

export default function PricingStep() {
  const d = useListingDraftStore();
  const [errors, setErrors] = useState<Errors>({});

  const next = () => {
    const r = listingPricingSchema.safeParse({
      price: d.price,
      isNegotiable: d.isNegotiable,
      locationId: d.locationId,
      deliveryOptions: d.deliveryOptions,
    });
    if (!r.success) {
      const e: Errors = {};
      for (const issue of r.error.issues) e[issue.path[0] as keyof Errors] ??= issue.message;
      setErrors(e);
      return;
    }
    setErrors({});
    router.push('/listing-form/preview');
  };

  return (
    <StepScreen step={4} title="Price and handover" onNext={next}>
      <Input
        label="Price (₱)"
        placeholder="0"
        keyboardType="decimal-pad"
        value={d.price}
        onChangeText={(t) => d.update({ price: t.replace(/[^0-9.]/g, '') })}
        leftIcon="pricetag-outline"
        error={errors.price}
      />
      <SwitchRow
        label="Open to offers"
        description="Buyers can send you a price offer."
        value={d.isNegotiable}
        onChange={(isNegotiable) => d.update({ isNegotiable })}
      />
      <LocationPicker
        label="Item location"
        value={d.locationId}
        onChange={(locationId) => d.update({ locationId })}
        error={errors.locationId}
      />
      <ChipSelect
        label="Handover options"
        required
        multiple
        options={DELIVERY}
        value={d.deliveryOptions}
        onChange={(v) => d.update({ deliveryOptions: v as DeliveryOption[] })}
        error={errors.deliveryOptions}
      />
      <Card variant="muted" className="flex-row gap-3">
        <Icon name="shield-checkmark-outline" color="primary" />
        <View className="flex-1">
          <Text variant="label">Stay safe</Text>
          <Text variant="caption" tone="muted">
            Meet in busy public places, let buyers inspect items, and never share bank passwords or PINs. Pickle Hub
            doesn&apos;t handle payments.
          </Text>
        </View>
      </Card>
    </StepScreen>
  );
}
