import { useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Modal, Pressable, View } from 'react-native';
import { Button, Icon, Input, ModalSafeArea, Skeleton, Text, renderBouncyScroll } from '@/components/ui';
import { useDetectLocation } from '@/features/location/useDetectLocation';
import { cn } from '@/lib/cn';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { useLocation, useLocationSearch } from '../hooks';
import type { Location } from '../api';

interface LocationPickerProps {
  label?: string;
  value: string | null | undefined;
  onChange: (locationId: string) => void;
  error?: string;
  /** "field" for forms; "chip" for a compact header selector. */
  variant?: 'field' | 'chip';
}

export function formatLocation(location: Pick<Location, 'name' | 'province'>): string {
  return location.province ? `${location.name}, ${location.province}` : location.name;
}

/** Searchable picker over the 1,600+ PSGC cities and municipalities. */
export function LocationPicker({
  label = 'City or municipality',
  value,
  onChange,
  error,
  variant = 'field',
}: LocationPickerProps) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState('');
  const debouncedTerm = useDebouncedValue(term, 250);
  const selected = useLocation(value);
  const results = useLocationSearch(debouncedTerm);
  const { detect, detecting, feedback, clearFeedback } = useDetectLocation();

  const close = () => {
    setOpen(false);
    clearFeedback();
  };

  const pickCurrentLocation = async () => {
    const found = await detect();
    if (found) {
      onChange(found.id);
      close();
    }
  };

  const trigger =
    variant === 'chip' ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Browsing location: ${selected.data ? formatLocation(selected.data) : 'not set'}. Change`}
        onPress={() => setOpen(true)}
        hitSlop={8}
        className="min-h-11 max-w-full flex-row items-center gap-1.5 self-start active:opacity-70"
      >
        <Icon name="location" size={18} color="primary" />
        <Text weight="medium" numberOfLines={1} className="shrink">
          {selected.data ? selected.data.name : 'Set your location'}
        </Text>
        <Icon name="chevron-down" size={16} color="text-muted" />
      </Pressable>
    ) : null;

  return (
    <View className={variant === 'field' ? 'gap-1.5' : undefined}>
      {trigger}
      {variant === 'field' ? <Text variant="label">{label}</Text> : null}
      {variant === 'field' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${selected.data ? formatLocation(selected.data) : 'not selected'}`}
          onPress={() => setOpen(true)}
          className={cn(
            'min-h-12 flex-row items-center rounded-lg border bg-surface px-3',
            error ? 'border-danger' : 'border-border',
          )}
        >
          <Icon name="location-outline" size={20} color="text-muted" />
          <Text className="ml-2 flex-1" tone={selected.data ? 'default' : 'muted'} numberOfLines={1}>
            {selected.data ? formatLocation(selected.data) : 'Select your city or municipality'}
          </Text>
          <Icon name="chevron-down" size={18} color="text-muted" />
        </Pressable>
      ) : null}
      {error ? (
        <Text variant="caption" tone="danger">
          {error}
        </Text>
      ) : null}

      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
        <ModalSafeArea className="flex-1 bg-background">
          <View className="flex-row items-center justify-between px-5 py-3">
            <Text variant="heading">Choose location</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={close}>
              <Icon name="close" size={26} />
            </Pressable>
          </View>
          <View className="px-5 pb-3">
            <Input
              leftIcon="search"
              placeholder="Search city or municipality"
              value={term}
              onChangeText={setTerm}
              autoFocus
              autoCorrect={false}
              returnKeyType="search"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Use my current location"
              accessibilityState={{ busy: detecting }}
              disabled={detecting}
              onPress={() => void pickCurrentLocation()}
              className="mt-3 flex-row items-center gap-3 rounded-lg bg-surface-muted px-3 py-3 active:opacity-70"
            >
              {detecting ? <ActivityIndicator size="small" /> : <Icon name="navigate" size={20} color="primary" />}
              <View className="flex-1">
                <Text weight="medium">{detecting ? 'Finding your city…' : 'Use my current location'}</Text>
                <Text variant="caption" tone="muted">
                  Only your city or municipality is used, never your exact position.
                </Text>
              </View>
            </Pressable>
            {feedback ? (
              <View className="mt-2 gap-2">
                <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">
                  {feedback.message}
                </Text>
                {feedback.openSettings ? (
                  <Button
                    title="Open Settings"
                    variant="secondary"
                    size="sm"
                    fullWidth={false}
                    onPress={() => void Linking.openSettings()}
                  />
                ) : null}
              </View>
            ) : null}
          </View>
          {results.isPending ? (
            <View className="gap-3 px-5">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} height={44} />
              ))}
            </View>
          ) : (
            <FlatList
              renderScrollComponent={renderBouncyScroll}
              data={results.data ?? []}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              contentContainerClassName="px-5 pb-8"
              ListEmptyComponent={
                <Text tone="muted" className="py-8 text-center">
                  {results.isError ? 'Could not load locations. Check your connection.' : 'No matching places.'}
                </Text>
              }
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    onChange(item.id);
                    close();
                  }}
                  className="flex-row items-center justify-between border-b border-border py-3.5 active:opacity-70"
                >
                  <View className="flex-1">
                    <Text weight="medium">{item.name}</Text>
                    <Text variant="caption" tone="muted">
                      {[item.province, item.region].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                  {item.id === value ? <Icon name="checkmark-circle" color="primary" /> : null}
                </Pressable>
              )}
            />
          )}
        </ModalSafeArea>
      </Modal>
    </View>
  );
}
