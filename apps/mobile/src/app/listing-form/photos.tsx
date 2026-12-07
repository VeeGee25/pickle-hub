import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { LIMITS } from '@picklehub/shared';
import { Button, Icon, Text } from '@/components/ui';
import { StepScreen } from '@/features/sell/components/StepScreen';
import { useListingDraftStore } from '@/features/sell/draftStore';
import { ImageSelectionError, pickPhotos } from '@/features/sell/images';

export default function PhotosStep() {
  const images = useListingDraftStore((s) => s.images);
  const update = useListingDraftStore((s) => s.update);
  const [busy, setBusy] = useState<'camera' | 'library' | null>(null);
  const remaining = LIMITS.imagesMax - images.length;

  const add = async (source: 'camera' | 'library') => {
    setBusy(source);
    try {
      const added = await pickPhotos(source, remaining);
      if (added.length) update({ images: [...useListingDraftStore.getState().images, ...added] });
    } catch (e) {
      Alert.alert(
        'Photos',
        e instanceof ImageSelectionError ? e.message : 'Could not add that photo. Please try another.',
      );
    } finally {
      setBusy(null);
    }
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= images.length) return;
    const next = [...images];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    update({ images: next });
  };

  const remove = (key: string) => update({ images: images.filter((i) => i.key !== key) });

  return (
    <StepScreen
      step={1}
      title="Add photos"
      subtitle={`Clear, well-lit photos sell faster. Up to ${LIMITS.imagesMax}; the first is the cover.`}
      onNext={() => router.push('/listing-form/details')}
      nextDisabled={images.length === 0}
    >
      <View className="flex-row flex-wrap gap-3">
        {images.map((img, i) => (
          <View key={img.key} className="w-[31%] gap-1">
            <View className="aspect-square overflow-hidden rounded-lg bg-surface-muted">
              <Image
                source={{ uri: img.uri }}
                style={{ flex: 1 }}
                contentFit="cover"
                accessibilityLabel={`Photo ${i + 1}`}
              />
              {i === 0 ? (
                <View className="absolute bottom-1 left-1 rounded-full bg-accent px-2 py-0.5">
                  <Text variant="caption" weight="semibold" className="text-accent-foreground">
                    Cover
                  </Text>
                </View>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove photo ${i + 1}`}
                onPress={() => remove(img.key)}
                hitSlop={8}
                className="absolute right-1 top-1 h-7 w-7 items-center justify-center rounded-full bg-black/60"
              >
                <Icon name="close" size={16} color="primary-foreground" />
              </Pressable>
            </View>
            <View className="flex-row justify-between">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Move photo ${i + 1} earlier`}
                disabled={i === 0}
                onPress={() => move(i, i - 1)}
                hitSlop={6}
                className={i === 0 ? 'opacity-30' : ''}
              >
                <Icon name="chevron-back" size={20} color="text-muted" />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Move photo ${i + 1} later`}
                disabled={i === images.length - 1}
                onPress={() => move(i, i + 1)}
                hitSlop={6}
                className={i === images.length - 1 ? 'opacity-30' : ''}
              >
                <Icon name="chevron-forward" size={20} color="text-muted" />
              </Pressable>
            </View>
          </View>
        ))}
      </View>

      {remaining > 0 ? (
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button
              title="Take photo"
              variant="secondary"
              icon="camera-outline"
              loading={busy === 'camera'}
              disabled={busy !== null}
              onPress={() => void add('camera')}
            />
          </View>
          <View className="flex-1">
            <Button
              title="Gallery"
              variant="secondary"
              icon="images-outline"
              loading={busy === 'library'}
              disabled={busy !== null}
              onPress={() => void add('library')}
            />
          </View>
        </View>
      ) : (
        <Text tone="muted">You have added the maximum of {LIMITS.imagesMax} photos.</Text>
      )}
    </StepScreen>
  );
}
