import { memo } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { Icon, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import type { PendingMessage } from '../types';

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });
}

interface MessageBubbleProps {
  message: PendingMessage;
  mine: boolean;
  /** Signed URL for a private photo (null while loading). */
  imageUrl: string | null;
  seen: boolean;
  onOpenImage?: (uri: string) => void;
}

export const MessageBubble = memo(function MessageBubble({
  message,
  mine,
  imageUrl,
  seen,
  onOpenImage,
}: MessageBubbleProps) {
  if (message.kind === 'system') {
    return (
      <View className="my-1 items-center px-6">
        <Text variant="caption" tone="muted" className="text-center">
          {message.body}
        </Text>
      </View>
    );
  }

  const photo = message.localImageUri ?? imageUrl;
  return (
    <View className={cn('max-w-[80%] gap-1', mine ? 'self-end items-end' : 'self-start items-start')}>
      {message.kind === 'image' ? (
        <Pressable
          accessibilityRole="imagebutton"
          accessibilityLabel="Photo. Opens full screen."
          disabled={!photo}
          onPress={() => photo && onOpenImage?.(photo)}
          className="overflow-hidden rounded-lg bg-surface-muted"
        >
          {photo ? (
            <Image source={{ uri: photo }} style={{ width: 220, height: 220 }} contentFit="cover" transition={150} />
          ) : (
            <View style={{ width: 220, height: 220 }} className="items-center justify-center">
              <Icon name="image-outline" color="text-muted" />
            </View>
          )}
        </Pressable>
      ) : (
        <View
          className={cn(
            'rounded-2xl px-4 py-2.5',
            mine ? 'rounded-br-md bg-primary' : 'rounded-bl-md bg-surface-muted',
          )}
        >
          <Text tone={mine ? 'inverse' : 'default'} selectable>
            {message.body}
          </Text>
        </View>
      )}
      <Text variant="caption" tone="muted">
        {message.pending ? 'Sending…' : timeLabel(message.created_at)}
        {mine && !message.pending && seen ? ' · Seen' : ''}
      </Text>
    </View>
  );
});
