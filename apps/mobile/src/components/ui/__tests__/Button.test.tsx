import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { Button } from '../Button';

async function renderButton(props: Partial<React.ComponentProps<typeof Button>> = {}) {
  const onPress = jest.fn();
  await render(
    <ThemeProvider>
      <Button title="Publish" onPress={onPress} {...props} />
    </ThemeProvider>,
  );
  return { onPress };
}

describe('Button', () => {
  it('renders an accessible button and handles presses', async () => {
    const { onPress } = await renderButton();
    const button = screen.getByRole('button', { name: 'Publish' });
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not fire when disabled', async () => {
    const { onPress } = await renderButton({ disabled: true });
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('shows a busy state and blocks presses while loading (prevents duplicate submissions)', async () => {
    const { onPress } = await renderButton({ loading: true });
    const button = screen.getByRole('button', { name: 'Publish' });
    expect(button).toBeBusy();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});
