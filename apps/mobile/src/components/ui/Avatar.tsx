import { View } from 'react-native';
import { Image } from 'expo-image';
import { cn } from '@/lib/cn';
import { Text } from './Text';

interface AvatarProps {
  uri?: string | null;
  name?: string | null;
  size?: number;
  className?: string;
}

function initials(name?: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? '').join('') || '?';
}

export function Avatar({ uri, name, size = 40, className }: AvatarProps) {
  const style = { width: size, height: size, borderRadius: size / 2 };
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={style}
        contentFit="cover"
        cachePolicy="memory-disk"
        transition={150}
        accessibilityLabel={name ? `${name}'s profile photo` : 'Profile photo'}
      />
    );
  }
  return (
    <View
      style={style}
      className={cn('items-center justify-center bg-primary', className)}
      accessibilityLabel={name ?? 'Profile'}
    >
      <Text weight="semibold" tone="inverse" style={{ fontSize: size * 0.38 }}>
        {initials(name)}
      </Text>
    </View>
  );
}
