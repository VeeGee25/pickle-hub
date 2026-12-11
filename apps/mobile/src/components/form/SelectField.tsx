import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { Icon, Input, ModalSafeArea, Text, renderBouncyScroll } from '@/components/ui';
import { cn } from '@/lib/cn';

export interface SelectOption {
  id: string;
  label: string;
}

interface SelectFieldProps {
  label: string;
  value: string | null;
  options: SelectOption[];
  onChange: (id: string) => void;
  placeholder?: string;
  error?: string;
  /** Extra row at the bottom of the list, e.g. "Other brand". */
  footerOption?: SelectOption;
}

/** A field that opens a searchable full-screen list. */
export function SelectField({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select',
  error,
  footerOption,
}: SelectFieldProps) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState('');
  const all = useMemo(() => (footerOption ? [...options, footerOption] : options), [options, footerOption]);
  const selected = all.find((o) => o.id === value);
  const filtered = useMemo(() => {
    const t = term.trim().toLowerCase();
    return t ? options.filter((o) => o.label.toLowerCase().includes(t)) : options;
  }, [options, term]);

  const choose = (id: string) => {
    onChange(id);
    setOpen(false);
    setTerm('');
  };

  return (
    <View className="gap-1.5">
      <Text variant="label">{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? 'not selected'}`}
        onPress={() => setOpen(true)}
        className={cn(
          'min-h-12 flex-row items-center rounded-lg border bg-surface px-3',
          error ? 'border-danger' : 'border-border-strong',
        )}
      >
        <Text className="flex-1" tone={selected ? 'default' : 'muted'} numberOfLines={1}>
          {selected?.label ?? placeholder}
        </Text>
        <Icon name="chevron-down" size={18} color="text-muted" />
      </Pressable>
      {error ? (
        <Text variant="caption" tone="danger">
          {error}
        </Text>
      ) : null}

      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
        <ModalSafeArea className="flex-1 bg-background">
          <View className="flex-row items-center justify-between px-5 py-3">
            <Text variant="heading">{label}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={12}
              onPress={() => setOpen(false)}
            >
              <Icon name="close" size={26} />
            </Pressable>
          </View>
          <View className="px-5 pb-3">
            <Input leftIcon="search" placeholder="Search" value={term} onChangeText={setTerm} autoCorrect={false} />
          </View>
          <FlatList
            renderScrollComponent={renderBouncyScroll}
            data={filtered}
            keyExtractor={(o) => o.id}
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="px-5 pb-8"
            ListFooterComponent={
              footerOption ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => choose(footerOption.id)}
                  className="py-3.5 active:opacity-70"
                >
                  <Text weight="medium" tone="primary">
                    {footerOption.label}
                  </Text>
                </Pressable>
              ) : undefined
            }
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: item.id === value }}
                onPress={() => choose(item.id)}
                className="flex-row items-center justify-between border-b border-border py-3.5 active:opacity-70"
              >
                <Text>{item.label}</Text>
                {item.id === value ? <Icon name="checkmark-circle" color="primary" /> : null}
              </Pressable>
            )}
          />
        </ModalSafeArea>
      </Modal>
    </View>
  );
}
