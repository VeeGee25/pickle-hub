import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CodeInput } from '@/components/form/CodeInput';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { MenuSheet } from '../MenuSheet';
import { Text } from '../Text';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

describe('headings', () => {
  it('announces title, section and heading text as headings, and nothing else', async () => {
    await render(
      <>
        <Text variant="title">Edit profile</Text>
        <Text variant="heading">Description</Text>
        <Text variant="display">₱9,500</Text>
        <Text>Body copy</Text>
      </>,
    );
    expect(screen.getByRole('header', { name: 'Edit profile' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Description' })).toBeTruthy();
    expect(screen.queryByRole('header', { name: '₱9,500' })).toBeNull();
    expect(screen.queryByRole('header', { name: 'Body copy' })).toBeNull();
  });
});

describe('MenuSheet', () => {
  it('keeps every action reachable as its own button, separate from the backdrop', async () => {
    const report = jest.fn();
    const onClose = jest.fn();
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <ThemeProvider>
          <MenuSheet
            visible
            onClose={onClose}
            actions={[{ label: 'Report conversation', icon: 'flag-outline', onPress: report }]}
          />
        </ThemeProvider>
      </SafeAreaProvider>,
    );
    expect(screen.getByRole('button', { name: 'Report conversation' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
    // The sheet is modal for screen readers (they close it with Cancel); a tap on the
    // backdrop still closes it.
    await fireEvent.press(screen.getByLabelText('Close menu', { includeHiddenElements: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('CodeInput', () => {
  it('reads out the digits entered so far', async () => {
    await render(
      <ThemeProvider>
        <CodeInput value="123" onChange={jest.fn()} />
      </ThemeProvider>,
    );
    const field = screen.getByRole('button', { name: 'Verification code' });
    expect(field.props.accessibilityValue).toEqual({ text: '1 2 3, 3 of 6 digits' });
  });
});
