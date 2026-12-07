import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import {
  CONDITION_LABELS,
  LIMITS,
  LISTING_CONDITIONS,
  listingDetailsSchema,
  type ListingCondition,
} from '@picklehub/shared';
import { ChipSelect } from '@/components/form/ChipSelect';
import { SelectField } from '@/components/form/SelectField';
import { Input } from '@/components/ui';
import { useCategories } from '@/features/catalog/hooks';
import { useBrands } from '@/features/listings/hooks';
import { StepScreen } from '@/features/sell/components/StepScreen';
import { useListingDraftStore } from '@/features/sell/draftStore';

const OTHER_BRAND = '__other__';
const CONDITION_OPTIONS = LISTING_CONDITIONS.map((c) => ({ value: c, label: CONDITION_LABELS[c] }));

type Errors = Partial<Record<'title' | 'categoryId' | 'condition' | 'brand' | 'description', string>>;

export default function DetailsStep() {
  const d = useListingDraftStore();
  const categories = useCategories();
  const brands = useBrands();
  const [errors, setErrors] = useState<Errors>({});
  const [otherBrand, setOtherBrand] = useState(d.brandId === null && d.brandOther.length > 0);

  const categoryOptions = useMemo(
    () => (categories.data ?? []).map((c) => ({ value: c.id, label: c.name })),
    [categories.data],
  );
  const brandOptions = useMemo(() => (brands.data ?? []).map((b) => ({ id: b.id, label: b.name })), [brands.data]);

  const next = () => {
    const result = listingDetailsSchema.safeParse({
      title: d.title,
      categoryId: d.categoryId,
      brandId: d.brandId,
      brandOther: d.brandId ? null : d.brandOther.trim() || null,
      model: d.model.trim() || null,
      condition: d.condition,
      description: d.description,
    });
    if (!result.success) {
      const e: Errors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] === 'brandOther' ? 'brand' : (issue.path[0] as keyof Errors);
        e[key] ??= issue.message;
      }
      setErrors(e);
      return;
    }
    setErrors({});
    router.push('/listing-form/specs');
  };

  return (
    <StepScreen step={2} title="Item details" onNext={next}>
      <ChipSelect
        label="Category"
        required
        options={categoryOptions}
        value={d.categoryId}
        onChange={(v) => d.setCategory(v as string)}
        error={errors.categoryId}
      />
      <Input
        label="Title"
        placeholder="e.g. JOOLA Perseus 16mm, lightly used"
        value={d.title}
        onChangeText={(title) => d.update({ title })}
        maxLength={LIMITS.titleMax}
        error={errors.title}
        hint={`${d.title.length}/${LIMITS.titleMax}`}
      />
      <SelectField
        label="Brand (optional)"
        placeholder="Select brand"
        value={otherBrand ? OTHER_BRAND : d.brandId}
        options={brandOptions}
        footerOption={{ id: OTHER_BRAND, label: 'Other brand…' }}
        onChange={(id) => {
          if (id === OTHER_BRAND) {
            setOtherBrand(true);
            d.update({ brandId: null });
          } else {
            setOtherBrand(false);
            d.update({ brandId: id, brandOther: '' });
          }
        }}
      />
      {otherBrand ? (
        <Input
          label="Brand name"
          value={d.brandOther}
          onChangeText={(brandOther) => d.update({ brandOther })}
          maxLength={50}
          error={errors.brand}
        />
      ) : null}
      <Input
        label="Model (optional)"
        placeholder="e.g. Vanguard Power Air"
        value={d.model}
        onChangeText={(model) => d.update({ model })}
        maxLength={80}
      />
      <ChipSelect
        label="Condition"
        required
        options={CONDITION_OPTIONS}
        value={d.condition}
        onChange={(v) => d.update({ condition: v as ListingCondition })}
        error={errors.condition}
      />
      <Input
        label="Description"
        placeholder="Usage, defects, what's included…"
        value={d.description}
        onChangeText={(description) => d.update({ description })}
        multiline
        maxLength={LIMITS.descriptionMax}
        textAlignVertical="top"
        className="min-h-32 py-3 font-sans text-base text-text"
        error={errors.description}
        hint={`${d.description.length}/${LIMITS.descriptionMax}`}
      />
    </StepScreen>
  );
}
