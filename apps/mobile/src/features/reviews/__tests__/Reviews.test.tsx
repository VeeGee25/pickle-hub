import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@/theme/ThemeProvider';
import type { Review } from '../api';
import { ReviewCard } from '../components/ReviewCard';
import { ratingSummary, StarRatingInput } from '../components/StarRating';

const review: Review = {
  id: 'r1',
  transaction_id: 't1',
  reviewer_id: 'buyer',
  reviewee_id: 'seller',
  reviewee_role: 'seller',
  listing_title: 'Selkirk Vanguard paddle',
  rating: 4,
  comment: 'Item as described',
  status: 'published',
  hidden_reason: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  reviewer: { id: 'buyer', username: 'kitchen_queen', display_name: 'Dev Buyer', avatar_path: null },
};

describe('StarRatingInput', () => {
  it('reports the tapped star', async () => {
    const onChange = jest.fn();
    await render(
      <ThemeProvider>
        <StarRatingInput value={0} onChange={onChange} />
      </ThemeProvider>,
    );
    expect(screen.getByText('Tap to rate')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('4 stars, Good'));
    expect(onChange).toHaveBeenCalledWith(4);
  });
});

describe('ratingSummary', () => {
  it('shows real counts only', () => {
    expect(ratingSummary(0, 0)).toBe('No reviews yet');
    expect(ratingSummary('4.5', 1)).toBe('★ 4.5 (1 review)');
    expect(ratingSummary(4.25, 12)).toBe('★ 4.3 (12 reviews)');
  });
});

describe('ReviewCard', () => {
  it('describes the deal from the reviewer’s side and shows the comment', async () => {
    await render(
      <ThemeProvider>
        <ReviewCard review={review} />
      </ThemeProvider>,
    );
    expect(screen.getByText('Dev Buyer')).toBeTruthy();
    expect(screen.getByText(/Bought Selkirk Vanguard paddle/)).toBeTruthy();
    expect(screen.getByLabelText('4 out of 5 stars')).toBeTruthy();
    expect(screen.getByText('Item as described')).toBeTruthy();
    expect(screen.queryByLabelText('Report review')).toBeNull();
  });

  it('offers reporting when allowed', async () => {
    const onReport = jest.fn();
    await render(
      <ThemeProvider>
        <ReviewCard review={{ ...review, reviewee_role: 'buyer' }} onReport={onReport} />
      </ThemeProvider>,
    );
    expect(screen.getByText(/Sold Selkirk Vanguard paddle/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Report review'));
    expect(onReport).toHaveBeenCalledWith(expect.objectContaining({ id: 'r1' }));
  });
});
