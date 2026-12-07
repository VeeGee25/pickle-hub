import { useState } from 'react';
import { View } from 'react-native';
import type { ZodType } from 'zod';
import {
  arrangementSchema,
  TRANSACTION_METHOD_LABELS,
  TRANSACTION_METHODS,
  type TransactionMethod,
} from '@picklehub/shared';
import { Button, Chip, Input, Sheet, Text } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';

interface ReasonSheetProps {
  visible: boolean;
  title: string;
  description: string;
  label: string;
  submitLabel: string;
  destructive?: boolean;
  schema: ZodType<string>;
  onClose: () => void;
  onSubmit: (reason: string) => Promise<void>;
}

/** Free-text reason (cancel a deal, report a problem). */
export function ReasonSheet(props: ReasonSheetProps) {
  return (
    <Sheet visible={props.visible} title={props.title} onClose={props.onClose}>
      <ReasonForm {...props} />
    </Sheet>
  );
}

function ReasonForm({ description, label, submitLabel, destructive, schema, onSubmit }: ReasonSheetProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const parsed = schema.safeParse(text);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please add more detail');
      return;
    }
    setBusy(true);
    try {
      await onSubmit(parsed.data);
    } catch (e) {
      setError(toUserMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Text tone="muted">{description}</Text>
      <Input
        label={label}
        value={text}
        onChangeText={(v) => {
          setText(v);
          setError(null);
        }}
        multiline
        maxLength={1000}
        className="min-h-28 py-3 font-sans text-base text-text"
        textAlignVertical="top"
        error={error ?? undefined}
        autoFocus
      />
      <Button
        title={submitLabel}
        variant={destructive ? 'danger' : 'primary'}
        loading={busy}
        onPress={() => void submit()}
      />
    </>
  );
}

interface ArrangementSheetProps {
  visible: boolean;
  initial: { method: TransactionMethod | null; details: string };
  onClose: () => void;
  onSubmit: (value: { method: TransactionMethod; details: string }) => Promise<void>;
}

/** How and where the item changes hands. */
export function ArrangementSheet({ visible, initial, onClose, onSubmit }: ArrangementSheetProps) {
  return (
    <Sheet visible={visible} title="Handover details" onClose={onClose}>
      <ArrangementForm initial={initial} onSubmit={onSubmit} />
    </Sheet>
  );
}

function ArrangementForm({ initial, onSubmit }: Pick<ArrangementSheetProps, 'initial' | 'onSubmit'>) {
  const [method, setMethod] = useState<TransactionMethod | null>(initial.method);
  const [details, setDetails] = useState(initial.details);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const parsed = arrangementSchema.safeParse({ method: method ?? undefined, details });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the details');
      return;
    }
    setBusy(true);
    try {
      await onSubmit(parsed.data);
    } catch (e) {
      setError(toUserMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <View className="gap-2">
        <Text variant="label">Method</Text>
        <View className="flex-row flex-wrap gap-2">
          {TRANSACTION_METHODS.map((m) => (
            <Chip key={m} label={TRANSACTION_METHOD_LABELS[m]} selected={method === m} onPress={() => setMethod(m)} />
          ))}
        </View>
      </View>
      <Input
        label="Place, date and time, or courier details"
        placeholder="e.g. Saturday 10 AM, SM North EDSA main entrance"
        value={details}
        onChangeText={setDetails}
        multiline
        maxLength={500}
        className="min-h-24 py-3 font-sans text-base text-text"
        textAlignVertical="top"
        hint="Pick a busy public place. Changing details resets both confirmations."
      />
      {error ? <Text tone="danger">{error}</Text> : null}
      <Button title="Save details" loading={busy} onPress={() => void submit()} />
    </>
  );
}
