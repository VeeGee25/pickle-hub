import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { CONDITION_LABELS, LISTING_CONDITIONS, type ListingCondition } from '@picklehub/shared';
import { ChipSelect } from '@/components/form/ChipSelect';
import { BouncyScrollView, Button, Icon, Input, ModalSafeArea, Text } from '@/components/ui';
import { useCategories } from '@/features/catalog/hooks';
import { useBrands, useCategoryAttributes } from '@/features/listings/hooks';
import type { SearchParams, SearchSort } from '@/features/listings/types';
import { LocationPicker } from '@/features/profile/components/LocationPicker';

export type Filters = Omit<SearchParams, 'query'>;

const SORTS: { value: SearchSort; label: string }[] = [
  { value: 'relevance', label: 'Best match' },
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
];
const CONDITIONS = LISTING_CONDITIONS.map((c) => ({ value: c, label: CONDITION_LABELS[c] }));

export function countActiveFilters(f: Filters): number {
  return (
    (f.categoryId ? 1 : 0) +
    (f.brandIds?.length ? 1 : 0) +
    (f.conditions?.length ? 1 : 0) +
    (f.minPrice != null || f.maxPrice != null ? 1 : 0) +
    (f.locationId ? 1 : 0) +
    Object.keys(f.attributes ?? {}).length
  );
}

interface FilterSheetProps {
  visible: boolean;
  value: Filters;
  onApply: (filters: Filters) => void;
  onClose: () => void;
}

export function FilterSheet({ visible, value, onApply, onClose }: FilterSheetProps) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {/* Mounted only while open, so its state starts from the current filters each time. */}
      {visible ? <FilterSheetBody value={value} onApply={onApply} onClose={onClose} /> : null}
    </Modal>
  );
}

function FilterSheetBody({ value, onApply, onClose }: Omit<FilterSheetProps, 'visible'>) {
  const [draft, setDraft] = useState<Filters>(value);
  const [minText, setMinText] = useState(value.minPrice != null ? String(value.minPrice) : '');
  const [maxText, setMaxText] = useState(value.maxPrice != null ? String(value.maxPrice) : '');
  const categories = useCategories();
  const brands = useBrands();
  const attrs = useCategoryAttributes(draft.categoryId);

  const priceError =
    minText && maxText && Number(minText) > Number(maxText) ? 'Minimum must be less than maximum' : undefined;

  const apply = () => {
    if (priceError) return;
    onApply({
      ...draft,
      minPrice: minText ? Number(minText) : undefined,
      maxPrice: maxText ? Number(maxText) : undefined,
    });
  };

  const filterableSelects = (attrs.data ?? []).filter((a) => a.is_filterable && a.type === 'select');

  return (
    <ModalSafeArea className="flex-1 bg-background">
      <View className="flex-row items-center justify-between px-5 py-3">
        <Pressable accessibilityRole="button" accessibilityLabel="Close filters" hitSlop={12} onPress={onClose}>
          <Icon name="close" size={26} />
        </Pressable>
        <Text variant="heading">Filters</Text>
        <Pressable
          accessibilityRole="button"
          hitSlop={12}
          onPress={() => {
            setDraft({ sort: draft.sort });
            setMinText('');
            setMaxText('');
          }}
        >
          <Text variant="label" tone="primary">
            Reset
          </Text>
        </Pressable>
      </View>

      <BouncyScrollView contentContainerClassName="gap-6 px-5 pb-8" keyboardShouldPersistTaps="handled">
        <ChipSelect
          label="Sort by"
          options={SORTS}
          value={draft.sort ?? 'relevance'}
          onChange={(v) => setDraft((d) => ({ ...d, sort: v as SearchSort }))}
        />
        <ChipSelect
          label="Category"
          options={(categories.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
          value={draft.categoryId ?? null}
          onChange={(v) =>
            setDraft((d) => ({
              ...d,
              categoryId: v === d.categoryId ? undefined : (v as string),
              attributes: undefined,
            }))
          }
        />
        {filterableSelects.map((a) => (
          <ChipSelect
            key={a.id}
            label={a.label}
            options={(a.options as string[]).map((o) => ({ value: o, label: o }))}
            value={(draft.attributes?.[a.key] as string | undefined) ?? null}
            onChange={(v) =>
              setDraft((d) => {
                const next = { ...(d.attributes ?? {}) };
                if (next[a.key] === v) delete next[a.key];
                else next[a.key] = v as string;
                return { ...d, attributes: next };
              })
            }
          />
        ))}
        <ChipSelect
          label="Condition"
          multiple
          options={CONDITIONS}
          value={draft.conditions ?? []}
          onChange={(v) => setDraft((d) => ({ ...d, conditions: v as ListingCondition[] }))}
        />
        <View className="gap-2">
          <Text variant="label">Price (₱)</Text>
          <View className="flex-row gap-3">
            <Input
              containerClassName="flex-1"
              placeholder="Min"
              keyboardType="number-pad"
              value={minText}
              onChangeText={(t) => setMinText(t.replace(/\D/g, ''))}
            />
            <Input
              containerClassName="flex-1"
              placeholder="Max"
              keyboardType="number-pad"
              value={maxText}
              onChangeText={(t) => setMaxText(t.replace(/\D/g, ''))}
            />
          </View>
          {priceError ? (
            <Text variant="caption" tone="danger">
              {priceError}
            </Text>
          ) : null}
        </View>
        <View className="gap-2">
          <LocationPicker
            label="Location"
            value={draft.locationId}
            onChange={(locationId) => setDraft((d) => ({ ...d, locationId }))}
          />
          {draft.locationId ? (
            <Pressable
              accessibilityRole="button"
              hitSlop={12}
              onPress={() => setDraft((d) => ({ ...d, locationId: undefined }))}
            >
              <Text variant="caption" tone="primary">
                Any location
              </Text>
            </Pressable>
          ) : null}
        </View>
        <ChipSelect
          label="Brand"
          multiple
          options={(brands.data ?? []).map((b) => ({ value: b.id, label: b.name }))}
          value={draft.brandIds ?? []}
          onChange={(v) => setDraft((d) => ({ ...d, brandIds: v as string[] }))}
        />
      </BouncyScrollView>
      <View className="border-t border-border px-5 pb-3 pt-3">
        <Button title="Show results" onPress={apply} disabled={!!priceError} />
      </View>
    </ModalSafeArea>
  );
}
