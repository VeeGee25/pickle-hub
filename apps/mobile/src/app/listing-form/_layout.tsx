import { Alert, Pressable } from 'react-native';
import { router, Stack } from 'expo-router';
import { Icon } from '@/components/ui';
import { useListingDraftStore } from '@/features/sell/draftStore';
import { useTheme } from '@/theme/ThemeProvider';

function CloseButton() {
  const isEditing = useListingDraftStore((s) => s.listingId !== null);
  const onClose = () =>
    Alert.alert(
      isEditing ? 'Stop editing?' : 'Leave listing?',
      isEditing
        ? 'Unsaved changes will be discarded.'
        : 'Your progress is kept on this device so you can continue later.',
      [
        { text: 'Keep editing', style: 'cancel' },
        {
          text: isEditing ? 'Discard changes' : 'Leave',
          style: 'destructive',
          onPress: () => {
            if (isEditing) useListingDraftStore.getState().reset();
            router.dismissAll();
          },
        },
      ],
    );
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={onClose}>
      <Icon name="close" size={26} />
    </Pressable>
  );
}

export default function ListingFormLayout() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerTitle: '',
        headerBackButtonDisplayMode: 'minimal',
        headerRight: () => <CloseButton />,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
