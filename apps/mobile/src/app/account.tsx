import { useState } from 'react';
import { Alert, View } from 'react-native';
import { deleteAccountSchema } from '@picklehub/shared';
import { Button, Card, Icon, Input, Screen, Sheet, Text } from '@/components/ui';
import { AccountDeletionError, deleteAccount } from '@/features/account/api';
import { useAuth } from '@/features/auth/AuthProvider';

function DeleteAccountSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const parsed = deleteAccountSchema.safeParse({ password, confirm: confirm.trim() });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the form');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(parsed.data.password);
      Alert.alert('Account deleted', 'Your account and personal data have been deleted.');
      // Signing out locally sends the app back to the guest experience.
    } catch (e) {
      setError(e instanceof AccountDeletionError ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      title="Delete account"
      onClose={onClose}
      footer={<Button title="Delete my account" variant="danger" loading={busy} onPress={() => void submit()} />}
    >
      <View className="gap-2">
        <Text weight="semibold">This can&apos;t be undone.</Text>
        <Text tone="muted">
          • Deleted: your email and password, profile photo, name, username, bio and location, your listing photos,
          drafts, saved items, notifications and blocks.
        </Text>
        <Text tone="muted">• Archived: your active and reserved listings.</Text>
        <Text tone="muted">
          • Kept, shown as &quot;Deleted user&quot;: your messages, reviews and completed deals, so the people you dealt
          with keep their records.
        </Text>
        <Text tone="muted">Finish or cancel any open deals first.</Text>
      </View>
      <Input
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        secureToggle
        autoCapitalize="none"
        autoComplete="current-password"
        leftIcon="lock-closed-outline"
      />
      <Input
        label="Type DELETE to confirm"
        value={confirm}
        onChangeText={setConfirm}
        autoCapitalize="characters"
        autoCorrect={false}
      />
      {error ? <Text tone="danger">{error}</Text> : null}
    </Sheet>
  );
}

export default function AccountScreen() {
  const { session } = useAuth();
  const [deleting, setDeleting] = useState(false);

  return (
    <Screen scroll edges={['left', 'right', 'bottom']} contentClassName="gap-6 pt-4">
      <Card className="gap-1">
        <Text variant="label" tone="muted">
          Email
        </Text>
        <Text>{session?.user.email ?? '—'}</Text>
        <Text variant="caption" tone="muted">
          Your email is private and is never shown to other users.
        </Text>
      </Card>

      <Card variant="warning" className="gap-3">
        <View className="flex-row items-center gap-2">
          <Icon name="warning-outline" color="danger" />
          <Text weight="semibold">Delete account</Text>
        </View>
        <Text variant="label" tone="muted">
          Permanently delete your Pickle Hub account and personal data.
        </Text>
        <Button title="Delete account" variant="danger" onPress={() => setDeleting(true)} />
      </Card>

      <DeleteAccountSheet visible={deleting} onClose={() => setDeleting(false)} />
    </Screen>
  );
}
