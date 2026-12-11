import { useState } from 'react';
import { FlatList, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Image } from 'expo-image';
import { Icon, Text, renderBouncyScroll } from '@/components/ui';
import { listingImageUrl } from '@/lib/storage';
import type { ListingImage } from '../types';

/** Full-width, swipeable photo gallery with a position indicator. */
export function ImageGallery({ images, title }: { images: ListingImage[]; title: string }) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);

  if (images.length === 0) {
    return (
      <View style={{ width, height: width }} className="items-center justify-center bg-surface-muted">
        <Icon name="image-outline" size={48} color="text-muted" />
      </View>
    );
  }

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));

  return (
    <View>
      <FlatList
        data={images}
        keyExtractor={(img) => img.id}
        horizontal
        pagingEnabled
        renderScrollComponent={renderBouncyScroll}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScrollEnd}
        renderItem={({ item, index: i }) => (
          <Image
            source={{ uri: listingImageUrl(item.storage_path) ?? undefined }}
            style={{ width, height: width }}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={150}
            accessibilityLabel={`${title}, photo ${i + 1} of ${images.length}`}
          />
        )}
      />
      {images.length > 1 ? (
        <View className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-1">
          <Text variant="caption" weight="semibold" className="text-white">
            {index + 1} / {images.length}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
