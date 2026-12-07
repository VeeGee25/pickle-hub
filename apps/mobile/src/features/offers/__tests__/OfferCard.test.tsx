import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@/theme/ThemeProvider';
import type { Offer } from '../api';
import { OfferCard } from '../components/OfferCard';

const base: Offer = {
  id: 'o1',
  listing_id: 'l1',
  conversation_id: 'c1',
  buyer_id: 'buyer',
  seller_id: 'seller',
  parent_offer_id: null,
  made_by: 'buyer',
  amount_php: 8000,
  status: 'pending',
  expires_at: new Date(Date.now() + 47 * 3_600_000).toISOString(),
  responded_at: null,
  created_at: new Date().toISOString(),
};

async function renderCard(offer: Partial<Offer>, myRole: 'buyer' | 'seller') {
  const onAction = jest.fn();
  await render(
    <ThemeProvider>
      <OfferCard offer={{ ...base, ...offer }} myRole={myRole} otherName="Dana" busy={false} onAction={onAction} />
    </ThemeProvider>,
  );
  return onAction;
}

describe('OfferCard', () => {
  it('lets the seller accept, counter or decline a buyer offer', async () => {
    const onAction = await renderCard({}, 'seller');
    expect(screen.getByText('₱8,000')).toBeTruthy();
    expect(screen.getByText('Offer from Dana')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Counter' }));
    expect(onAction).toHaveBeenCalledWith(expect.objectContaining({ id: 'o1' }), 'counter');
    expect(screen.getByRole('button', { name: 'Accept' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Decline' })).toBeTruthy();
  });

  it('only lets the buyer withdraw their own offer', async () => {
    await renderCard({}, 'buyer');
    expect(screen.getByText('Offer from you')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Withdraw' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull();
  });

  it('lets the buyer accept or decline a counteroffer but not counter again', async () => {
    await renderCard({ made_by: 'seller', parent_offer_id: 'o0', amount_php: 9000 }, 'buyer');
    expect(screen.getByText('Counteroffer from Dana')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Accept' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Counter' })).toBeNull();
  });

  it('shows no actions once an offer has expired, even before the server marks it', async () => {
    await renderCard({ expires_at: new Date(Date.now() - 60_000).toISOString() }, 'seller');
    expect(screen.getByText('Expired')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
