import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ReportSheet } from '../components/ReportSheet';

const mockMutate = jest.fn();
jest.mock('../hooks', () => ({
  useSubmitReport: () => ({ mutate: mockMutate, isPending: false }),
}));

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

async function renderSheet() {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ThemeProvider>
        <ReportSheet visible onClose={jest.fn()} target="listing" targetId="l1" />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

beforeEach(() => mockMutate.mockReset());

describe('ReportSheet', () => {
  it('asks for a reason first', async () => {
    await renderSheet();
    await fireEvent.press(screen.getByRole('button', { name: 'Send report' }));
    expect(screen.getByText('Choose a reason')).toBeTruthy();
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it('needs details when the reason is "Something else"', async () => {
    await renderSheet();
    await fireEvent.press(screen.getByText('Something else'));
    await fireEvent.changeText(screen.getByLabelText('Details'), 'too short');
    await fireEvent.press(screen.getByRole('button', { name: 'Send report' }));
    expect(screen.getByText('Describe the problem in at least 10 characters')).toBeTruthy();
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it('sends the report for the chosen target', async () => {
    await renderSheet();
    await fireEvent.press(screen.getByText('Counterfeit product'));
    await fireEvent.changeText(screen.getByLabelText('Details (optional)'), ' Logo looks off ');
    await fireEvent.press(screen.getByRole('button', { name: 'Send report' }));
    expect(mockMutate).toHaveBeenCalledWith(
      { target: 'listing', targetId: 'l1', input: { reason: 'counterfeit', details: 'Logo looks off' } },
      expect.any(Object),
    );
  });
});
