import { View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Card, EmptyState, Icon, Screen, Text } from '@/components/ui';
import { LEGAL_DOCUMENTS, type LegalDocumentKey } from '@/features/legal/content';

function isLegalKey(value: string | undefined): value is LegalDocumentKey {
  return !!value && value in LEGAL_DOCUMENTS;
}

export default function LegalDocumentScreen() {
  const { doc } = useLocalSearchParams<{ doc: string }>();

  if (!isLegalKey(doc)) {
    return (
      <Screen>
        <EmptyState icon="document-outline" title="Document not found" />
      </Screen>
    );
  }

  const document = LEGAL_DOCUMENTS[doc];
  return (
    <>
      <Stack.Screen options={{ title: document.title }} />
      <Screen scroll edges={['left', 'right', 'bottom']} contentClassName="gap-5 pt-2">
        <Card variant="warning" className="flex-row gap-3">
          <Icon name="alert-circle-outline" color="warning" />
          <Text variant="label" weight="regular" className="flex-1">
            Draft for review. This document has not yet been reviewed by a lawyer and is not final.
          </Text>
        </Card>
        <Text variant="caption" tone="muted">
          {document.updated}
        </Text>
        {document.sections.map((section) => (
          <View key={section.heading} className="gap-1.5">
            <Text variant="heading">{section.heading}</Text>
            <Text tone="muted">{section.body}</Text>
          </View>
        ))}
      </Screen>
    </>
  );
}
