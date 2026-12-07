import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ReportSheet } from '../components/ReportSheet';

const mockMutate = jest.fn();
jest.mock('../hooks', () => ({
  useSubmitReport: () => ({ mutate: mockMutate, isPending: false }),
}));

async function renderSheet() {
  await render(
    <ThemeProvider>
      <ReportSheet visible onClose={jest.fn()} target="listing" targetId="l1" />
    </ThemeProvider>,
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
