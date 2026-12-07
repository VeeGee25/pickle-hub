import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { MessageBubble } from '../components/MessageBubble';
import type { PendingMessage } from '../types';

const base: PendingMessage = {
  id: 'm1',
  conversation_id: 'c1',
  sender_id: 'me',
  kind: 'text',
  body: 'Is this still available?',
  image_path: null,
  offer_id: null,
  created_at: '2026-12-07T04:30:00.000Z',
};

type BubbleProps = Parameters<typeof MessageBubble>[0];

async function renderBubble(props: Partial<Omit<BubbleProps, 'message'>> & { message?: Partial<PendingMessage> }) {
  const { message, ...rest } = props;
  await render(
    <ThemeProvider>
      <MessageBubble message={{ ...base, ...message }} mine={false} imageUrl={null} seen={false} {...rest} />
    </ThemeProvider>,
  );
}

describe('MessageBubble', () => {
  it('renders the text body', async () => {
    await renderBubble({});
    expect(screen.getByText('Is this still available?')).toBeTruthy();
  });

  it('shows "Seen" only on my own delivered messages', async () => {
    await renderBubble({ mine: true, seen: true });
    expect(screen.getByText(/· Seen/)).toBeTruthy();
  });

  it('never shows "Seen" on the other person\'s messages', async () => {
    await renderBubble({ mine: false, seen: true });
    expect(screen.queryByText(/Seen/)).toBeNull();
  });

  it('shows "Sending…" for an optimistic message', async () => {
    await renderBubble({ mine: true, seen: true, message: { pending: true } });
    expect(screen.getByText('Sending…')).toBeTruthy();
    expect(screen.queryByText(/Seen/)).toBeNull();
  });

  it('renders system messages as centered notices without a timestamp', async () => {
    await renderBubble({
      message: { kind: 'system', sender_id: null, body: 'Offer accepted. The listing is now reserved.' },
    });
    expect(screen.getByText('Offer accepted. The listing is now reserved.')).toBeTruthy();
    expect(screen.queryByText(/Sending|Seen/)).toBeNull();
  });

  it('opens a photo full screen once its signed URL is ready', async () => {
    const onOpenImage = jest.fn();
    await renderBubble({
      message: { kind: 'image', body: null, image_path: 'c1/them/p.jpg' },
      imageUrl: 'https://example.test/signed.jpg',
      onOpenImage,
    });
    await fireEvent.press(screen.getByLabelText('Photo. Opens full screen.'));
    expect(onOpenImage).toHaveBeenCalledWith('https://example.test/signed.jpg');
  });
});
