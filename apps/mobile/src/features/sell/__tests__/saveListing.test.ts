import { useListingDraftStore } from '../draftStore';
import { DraftValidationError, saveListing } from '../saveListing';

const mockInsert = jest.fn();
const mockUpdate = jest.fn();
const mockUpload = jest.fn();
const mockRemove = jest.fn();
const mockRpc = jest.fn();
const mockPublish = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: { id: 'user-1' } } }) },
    from: () => ({
      insert: (row: unknown) => ({ select: () => ({ single: () => mockInsert(row) }) }),
      update: (row: unknown) => ({ eq: (_c: string, id: string) => mockUpdate(row, id) }),
    }),
    storage: {
      from: () => ({ upload: (...a: unknown[]) => mockUpload(...a), remove: (...a: unknown[]) => mockRemove(...a) }),
    },
    rpc: (...a: unknown[]) => mockRpc(...a),
  },
}));
jest.mock('expo-file-system', () => ({
  File: jest.fn().mockImplementation(() => ({ arrayBuffer: async () => new ArrayBuffer(8) })),
}));
jest.mock('@/features/listings/api', () => ({ publishListing: (id: string) => mockPublish(id) }));
jest.mock('@/lib/uuid', () => ({ uuidv4: () => 'file-uuid' }));
const mockMakeThumbnail = jest.fn();
jest.mock('../images', () => ({ makeThumbnail: (...a: unknown[]) => mockMakeThumbnail(...a) }));

const CATEGORY = '11111111-1111-4111-8111-111111111111';
const LOCATION = '22222222-2222-4222-8222-222222222222';

function fillDraft() {
  useListingDraftStore.getState().reset({
    images: [{ key: 'img-1', uri: 'file:///photo.jpg', width: 800, height: 600 }],
    categoryId: CATEGORY,
    title: 'JOOLA Perseus 16mm',
    condition: 'like_new',
    price: '9500',
    locationId: LOCATION,
    deliveryOptions: ['meetup'],
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockInsert.mockResolvedValue({ data: { id: 'listing-1', status: 'draft' }, error: null });
  mockUpdate.mockResolvedValue({ error: null });
  mockUpload.mockResolvedValue({ error: null });
  mockRpc.mockResolvedValue({ data: [], error: null });
  mockPublish.mockResolvedValue(undefined);
  mockMakeThumbnail.mockResolvedValue('file:///thumb.jpg');
});

describe('saveListing', () => {
  it('creates the listing, uploads photos into the owner folder, syncs order and publishes', async () => {
    fillDraft();
    const id = await saveListing({ publish: true });

    expect(id).toBe('listing-1');
    expect(mockInsert).toHaveBeenCalledTimes(1);
    expect(mockInsert.mock.calls[0][0]).toMatchObject({
      title: 'JOOLA Perseus 16mm',
      price_php: 9500,
      category_id: CATEGORY,
    });
    expect(mockUpload).toHaveBeenCalledWith('user-1/listing-1/file-uuid.jpg', expect.any(ArrayBuffer), {
      contentType: 'image/jpeg',
      upsert: false,
    });
    expect(mockMakeThumbnail).toHaveBeenCalledWith('file:///photo.jpg', 800, 600);
    expect(mockUpload).toHaveBeenCalledWith('user-1/listing-1/thumbs/file-uuid.jpg', expect.any(ArrayBuffer), {
      contentType: 'image/jpeg',
      upsert: false,
    });
    expect(mockRpc).toHaveBeenCalledWith('sync_listing_images', {
      _listing_id: 'listing-1',
      _images: [{ path: 'user-1/listing-1/file-uuid.jpg', width: 800, height: 600 }],
    });
    expect(mockPublish).toHaveBeenCalledWith('listing-1');
  });

  it('does not create a duplicate listing or re-upload finished photos when retried', async () => {
    fillDraft();
    mockRpc.mockResolvedValueOnce({ data: null, error: { code: 'NETWORK', message: 'offline' } });
    await expect(saveListing({ publish: true })).rejects.toBeTruthy();

    // Progress was recorded: the listing id and uploaded path survive the failure.
    expect(useListingDraftStore.getState().listingId).toBe('listing-1');
    expect(useListingDraftStore.getState().images[0]?.path).toBe('user-1/listing-1/file-uuid.jpg');

    await saveListing({ publish: true });
    expect(mockInsert).toHaveBeenCalledTimes(1); // no second listing
    expect(mockUpdate).toHaveBeenCalledTimes(1); // retry updates instead
    expect(mockUpload).toHaveBeenCalledTimes(2); // photo + thumbnail, not uploaded again on retry
    expect(mockPublish).toHaveBeenCalledTimes(1);
  });

  it('rejects publishing without photos before touching the server', async () => {
    fillDraft();
    useListingDraftStore.getState().update({ images: [] });
    await expect(saveListing({ publish: true })).rejects.toBeInstanceOf(DraftValidationError);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it('validates fields with the shared schemas', async () => {
    fillDraft();
    useListingDraftStore.getState().update({ price: '0' });
    await expect(saveListing({ publish: false })).rejects.toThrow('Minimum price is ₱1');
  });

  it('deletes storage files for photos the seller removed', async () => {
    fillDraft();
    mockRpc.mockResolvedValueOnce({ data: ['user-1/listing-1/old.jpg'], error: null });
    await saveListing({ publish: false });
    expect(mockRemove).toHaveBeenCalledWith(['user-1/listing-1/old.jpg', 'user-1/listing-1/thumbs/old.jpg']);
    expect(mockPublish).not.toHaveBeenCalled();
  });
});

describe('thumbnails', () => {
  it('a failed thumbnail never fails the save (cards fall back to the full photo)', async () => {
    fillDraft();
    mockMakeThumbnail.mockRejectedValueOnce(new Error('manipulator failed'));
    await expect(saveListing({ publish: true })).resolves.toBe('listing-1');
    expect(mockUpload).toHaveBeenCalledTimes(1); // only the full photo
    expect(mockPublish).toHaveBeenCalledWith('listing-1');
  });
});

describe('draft store', () => {
  it('clears category-specific specs when the category changes', () => {
    fillDraft();
    useListingDraftStore.getState().update({ attributes: { core_thickness: 16 } });
    useListingDraftStore.getState().setCategory(CATEGORY);
    expect(useListingDraftStore.getState().attributes).toEqual({ core_thickness: 16 });
    useListingDraftStore.getState().setCategory('33333333-3333-4333-8333-333333333333');
    expect(useListingDraftStore.getState().attributes).toEqual({});
  });
});
