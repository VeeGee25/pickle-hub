import { act, render, screen } from '@testing-library/react-native';
import { Keyboard, Platform, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { ReactTestRendererJSON } from 'react-test-renderer';
import { ModalSafeArea } from '../ModalSafeArea';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 48 } };

/** The padded wrapper: the first node in the tree that sets paddingBottom. */
function padding() {
  const find = (
    node: ReactTestRendererJSON | ReactTestRendererJSON[] | string | null,
  ): Record<string, unknown> | null => {
    if (!node || typeof node === 'string') return null;
    if (Array.isArray(node)) return node.map(find).find(Boolean) ?? null;
    const style = StyleSheet.flatten(node.props.style as object) as Record<string, unknown> | undefined;
    if (style && 'paddingBottom' in style) return style;
    return find(node.children as ReactTestRendererJSON[] | null);
  };
  return find(screen.toJSON() as ReactTestRendererJSON);
}

describe('ModalSafeArea on Android', () => {
  const listeners: Record<string, () => void> = {};

  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'android');
    jest.spyOn(Keyboard, 'isVisible').mockReturnValue(false);
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, cb: () => void) => {
      listeners[event] = cb;
      return { remove: jest.fn() };
    }) as unknown as typeof Keyboard.addListener);
  });

  afterEach(() => jest.restoreAllMocks());

  it('pads by the system bars, and drops the bottom padding while the keyboard is open', async () => {
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <ModalSafeArea>
          <Text>Offer form</Text>
        </ModalSafeArea>
      </SafeAreaProvider>,
    );
    expect(padding()).toMatchObject({ paddingTop: 24, paddingBottom: 48 });

    // The modal window already ends above the keyboard; padding again would hide "Send offer".
    await act(async () => listeners.keyboardDidShow?.());
    expect(padding()).toMatchObject({ paddingTop: 24, paddingBottom: 0 });

    await act(async () => listeners.keyboardDidHide?.());
    expect(padding()).toMatchObject({ paddingBottom: 48 });
  });
});
