import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Button, Screen, Text } from '@/components/ui';

interface StepScreenProps {
  step: number;
  total?: number;
  title: string;
  subtitle?: string;
  children: ReactNode;
  nextLabel?: string;
  onNext: () => void;
  nextDisabled?: boolean;
  loading?: boolean;
  secondary?: { label: string; onPress: () => void; loading?: boolean };
}

export function StepScreen({
  step,
  total = 5,
  title,
  subtitle,
  children,
  nextLabel = 'Next',
  onNext,
  nextDisabled,
  loading,
  secondary,
}: StepScreenProps) {
  return (
    <Screen edges={['left', 'right', 'bottom']} keyboardAware>
      <View className="h-1 w-full bg-surface-muted" accessibilityLabel={`Step ${step} of ${total}`}>
        <View className="h-1 bg-primary" style={{ width: `${(step / total) * 100}%` }} />
      </View>
      <Screen scroll edges={[]} contentClassName="gap-5 pt-5">
        <View className="gap-1">
          <Text variant="caption" tone="muted">
            Step {step} of {total}
          </Text>
          <Text variant="title">{title}</Text>
          {subtitle ? <Text tone="muted">{subtitle}</Text> : null}
        </View>
        {children}
      </Screen>
      <View className="gap-2 border-t border-border bg-background px-5 pb-2 pt-3">
        <Button title={nextLabel} onPress={onNext} disabled={nextDisabled} loading={loading} />
        {secondary ? (
          <Button title={secondary.label} variant="ghost" onPress={secondary.onPress} loading={secondary.loading} />
        ) : null}
      </View>
    </Screen>
  );
}
