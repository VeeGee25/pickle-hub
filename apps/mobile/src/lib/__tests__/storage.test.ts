import { listingThumbPath } from '../storage';

jest.mock('../supabase', () => ({ supabase: {} }));

describe('listingThumbPath', () => {
  it('puts the thumbnail in a thumbs folder next to the photo', () => {
    expect(listingThumbPath('seller/listing/abc.jpg')).toBe('seller/listing/thumbs/abc.jpg');
  });
});
