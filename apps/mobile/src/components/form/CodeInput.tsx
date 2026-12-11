import { useRef } from 'react';
import { Pressable, TextInput, View, type TextInputInstance } from 'react-native';
import { cn } from '@/lib/cn';
import { Text } from '@/components/ui';

interface CodeInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  error?: boolean;
}

/** One-time-code entry: a single hidden TextInput rendered as boxes (supports paste and SMS/email autofill). */
export function CodeInput({ value, onChange, length = 6, error = false }: CodeInputProps) {
  const inputRef = useRef<TextInputInstance>(null);
  const digits = value.split('');

  return (
    <Pressable
      onPress={() => inputRef.current?.focus()}
      accessibilityRole="button"
      accessibilityLabel="Verification code"
      accessibilityValue={{
        text: digits.length ? `${digits.join(' ')}, ${digits.length} of ${length} digits` : 'Empty',
      }}
      accessibilityHint={`Double tap to enter the ${length}-digit code`}
    >
      <View className="flex-row justify-between gap-2">
        {Array.from({ length }, (_, i) => (
          <View
            key={i}
            className={cn(
              'h-14 flex-1 items-center justify-center rounded-lg border bg-surface',
              error ? 'border-danger' : i === digits.length ? 'border-primary' : 'border-border-strong',
            )}
          >
            <Text variant="title">{digits[i] ?? ''}</Text>
          </View>
        ))}
      </View>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={length}
        autoFocus
        className="absolute h-px w-px opacity-0"
      />
    </Pressable>
  );
}
