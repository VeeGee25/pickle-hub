import { useState } from 'react';
import { Alert, View } from 'react-native';
import {
  LIMITS,
  REPORT_REASON_LABELS,
  REPORT_REASONS,
  reportSchema,
  type ReportReason,
  type ReportTarget,
} from '@picklehub/shared';
import { Button, Chip, Input, Sheet, Text } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { useSubmitReport } from '../hooks';

const TARGET_LABEL: Record<ReportTarget, string> = {
  listing: 'listing',
  user: 'user',
  conversation: 'conversation',
  review: 'review',
};

interface ReportSheetProps {
  visible: boolean;
  onClose: () => void;
  target: ReportTarget;
  targetId: string;
}

export function ReportSheet({ visible, onClose, target, targetId }: ReportSheetProps) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | null>(null);
  const report = useSubmitReport();

  const send = () => {
    const parsed = reportSchema.safeParse({ reason, details });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check your report');
      return;
    }
    report.mutate(
      { target, targetId, input: parsed.data },
      {
        onSuccess: () => {
          onClose();
          Alert.alert(
            'Report sent',
            'Thanks for letting us know. Your report is saved for the Pickle Hub moderators. If you feel unsafe, you can also block this user.',
          );
        },
        onError: (e) => setError(toUserMessage(e)),
      },
    );
  };

  return (
    <Sheet
      visible={visible}
      title={`Report ${TARGET_LABEL[target]}`}
      onClose={onClose}
      footer={<Button title="Send report" variant="danger" loading={report.isPending} onPress={send} />}
    >
      <Text tone="muted">
        What&apos;s wrong? Reports are private: the other person isn&apos;t told who reported them.
      </Text>
      <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
        {REPORT_REASONS.map((r) => (
          <Chip
            key={r}
            label={REPORT_REASON_LABELS[r]}
            selected={reason === r}
            onPress={() => {
              setReason(r);
              setError(null);
            }}
          />
        ))}
      </View>
      <Input
        label={reason === 'other' ? 'Details' : 'Details (optional)'}
        value={details}
        onChangeText={setDetails}
        multiline
        maxLength={LIMITS.reportDetailsMax}
        placeholder="What happened? Include anything that helps the moderators."
        className="min-h-24 py-3 font-sans text-base text-text"
        textAlignVertical="top"
      />
      {error ? <Text tone="danger">{error}</Text> : null}
    </Sheet>
  );
}
