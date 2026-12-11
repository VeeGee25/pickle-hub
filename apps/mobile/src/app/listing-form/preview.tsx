import { useState } from 'react';
import { Alert, FlatList, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { CONDITION_LABELS, DELIVERY_OPTION_LABELS, formatPHP } from '@picklehub/shared';
import { Text, renderBouncyScroll } from '@/components/ui';
import { useRequireActive } from '@/features/auth/useRequireActive';
import { useCategories } from '@/features/catalog/hooks';
import { SpecList } from '@/features/listings/components/SpecList';
import { useBrands, useCategoryAttributes, useInvalidateListings } from '@/features/listings/hooks';
import { formatLocation } from '@/features/profile/components/LocationPicker';
import { useLocation } from '@/features/profile/hooks';
import { StepScreen } from '@/features/sell/components/StepScreen';
import { useListingDraftStore } from '@/features/sell/draftStore';
import { DraftValidationError, saveListing } from '@/features/sell/saveListing';
import { toUserMessage } from '@/lib/errors';

export default function PreviewStep() {
  const d = useListingDraftStore();
  const categories = useCategories();
  const brands = useBrands();
  const defs = useCategoryAttributes(d.categoryId);
  const location = useLocation(d.locationId);
  const invalidate = useInvalidateListings();
  const [saving, setSaving] = useState<'publish' | 'save' | null>(null);
  const requireActive = useRequireActive();

  const category = categories.data?.find((c) => c.id === d.categoryId);
  const brandName = d.brandId ? brands.data?.find((b) => b.id === d.brandId)?.name : d.brandOther || null;

  const status = d.listingStatus;
  const primary =
    status === 'active'
      ? { label: 'Save changes', publish: false }
      : status === 'archived'
        ? { label: 'Save and relist', publish: true }
        : { label: 'Publish listing', publish: true };
  const secondary = status === null || status === 'draft' ? 'Save as draft' : status === 'archived' ? 'Save' : null;

  const submit = async (publish: boolean, which: 'publish' | 'save') => {
    if (saving) return; // guard against double taps
    setSaving(which);
    try {
      const id = await saveListing({ publish });
      await invalidate(id);
      useListingDraftStore.getState().reset();
      router.dismissAll();
      router.push({ pathname: '/listing/[id]', params: { id } });
    } catch (e) {
      Alert.alert(
        publish ? 'Could not publish' : 'Could not save',
        e instanceof DraftValidationError
          ? e.message
          : toUserMessage(e, 'Check your connection and try again. Your progress is saved.'),
      );
    } finally {
      setSaving(null);
    }
  };

  return (
    <StepScreen
      step={5}
      title="Preview"
      subtitle="This is how buyers will see your listing."
      nextLabel={primary.label}
      onNext={() => requireActive('sell items', () => void submit(primary.publish, 'publish'))}
      loading={saving === 'publish'}
      nextDisabled={saving !== null}
      secondary={
        secondary
          ? {
              label: secondary,
              onPress: () => requireActive('sell items', () => void submit(false, 'save')),
              loading: saving === 'save',
            }
          : undefined
      }
    >
      <FlatList
        horizontal
        renderScrollComponent={renderBouncyScroll}
        data={d.images}
        keyExtractor={(i) => i.key}
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-2"
        renderItem={({ item }) => (
          <Image source={{ uri: item.uri }} style={{ width: 220, height: 220, borderRadius: 12 }} contentFit="cover" />
        )}
      />
      <View className="gap-1">
        <Text variant="title">{d.title}</Text>
        <Text variant="title" tone="primary">
          {d.price ? formatPHP(Number(d.price)) : '—'}
        </Text>
        {d.isNegotiable ? (
          <Text variant="caption" tone="muted">
            Open to offers
          </Text>
        ) : null}
      </View>
      <SpecList
        defs={defs.data ?? []}
        values={d.attributes}
        extra={[
          ['Category', category?.name ?? '—'],
          ['Condition', d.condition ? CONDITION_LABELS[d.condition] : '—'],
          ...(brandName ? ([['Brand', brandName]] as [string, string][]) : []),
          ...(d.model ? ([['Model', d.model]] as [string, string][]) : []),
          ['Location', location.data ? formatLocation(location.data) : '—'],
          ['Handover', d.deliveryOptions.map((o) => DELIVERY_OPTION_LABELS[o]).join(', ')],
        ]}
      />
      {d.description ? (
        <View className="gap-1">
          <Text variant="heading">Description</Text>
          <Text tone="muted">{d.description}</Text>
        </View>
      ) : null}
    </StepScreen>
  );
}
