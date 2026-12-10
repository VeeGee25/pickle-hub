const mockSignInWithIdToken = jest.fn();
const mockGoogle = {
  configure: jest.fn(),
  hasPlayServices: jest.fn(async () => true),
  signIn: jest.fn(),
  signOut: jest.fn(async () => null),
};
let mockExecutionEnvironment = 'standalone';
let mockWebClientId: string | undefined = 'web.apps.googleusercontent.com';
let mockHasNativeModule = true;

jest.mock('react-native', () => ({
  TurboModuleRegistry: {
    get: (name: string) => (mockHasNativeModule && name === 'RNGoogleSignin' ? {} : null),
  },
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  get default() {
    return { executionEnvironment: mockExecutionEnvironment };
  },
  ExecutionEnvironment: { StoreClient: 'storeClient' },
}));
jest.mock('@/lib/env', () => ({
  get env() {
    return { googleWebClientId: mockWebClientId, googleIosClientId: undefined };
  },
}));
jest.mock('@/lib/supabase', () => ({
  supabase: { auth: { signInWithIdToken: (...args: unknown[]) => mockSignInWithIdToken(...args) } },
}));
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: mockGoogle,
  statusCodes: { SIGN_IN_CANCELLED: 'CANCELLED', IN_PROGRESS: 'IN_PROGRESS', PLAY_SERVICES_NOT_AVAILABLE: 'NO_PS' },
  isErrorWithCode: (e: unknown) => typeof e === 'object' && e !== null && 'code' in e,
  isSuccessResponse: (r: { type: string }) => r.type === 'success',
  isCancelledResponse: (r: { type: string }) => r.type === 'cancelled',
}));

type GoogleModule = typeof import('../google');
function load(): GoogleModule {
  let mod!: GoogleModule;
  jest.isolateModules(() => {
    // A fresh copy per test: the module caches whether Google sign-in is available.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('../google') as GoogleModule;
  });
  return mod;
}

const success = (email: string) => ({ type: 'success', data: { idToken: 'id-token', user: { email } } });

beforeEach(() => {
  jest.clearAllMocks();
  mockExecutionEnvironment = 'standalone';
  mockWebClientId = 'web.apps.googleusercontent.com';
  mockHasNativeModule = true;
  mockSignInWithIdToken.mockResolvedValue({ error: null });
});

describe('Google sign-in availability', () => {
  it('is off when the app was built without the Google native module', () => {
    mockHasNativeModule = false;
    const google = load();
    expect(google.isGoogleSignInAvailable()).toBe(false);
  });

  it('signing out never fails without the native module', async () => {
    mockHasNativeModule = false;
    await expect(load().signOutOfGoogle()).resolves.toBeUndefined();
    expect(mockGoogle.signOut).not.toHaveBeenCalled();
  });

  it('is off in Expo Go', () => {
    mockExecutionEnvironment = 'storeClient';
    expect(load().isGoogleSignInAvailable()).toBe(false);
  });

  it('is off until the web client ID is configured', () => {
    mockWebClientId = undefined;
    expect(load().isGoogleSignInAvailable()).toBe(false);
  });

  it('is on in a real build with a client ID', () => {
    expect(load().isGoogleSignInAvailable()).toBe(true);
  });
});

describe('signInWithGoogle', () => {
  it('signs in to Supabase with the Google ID token', async () => {
    mockGoogle.signIn.mockResolvedValue(success('a@example.com'));
    await expect(load().signInWithGoogle()).resolves.toBe(true);
    expect(mockGoogle.configure).toHaveBeenCalledWith(
      expect.objectContaining({ webClientId: 'web.apps.googleusercontent.com' }),
    );
    expect(mockSignInWithIdToken).toHaveBeenCalledWith({ provider: 'google', token: 'id-token' });
  });

  it('returns false when the user cancels, without signing in', async () => {
    mockGoogle.signIn.mockResolvedValue({ type: 'cancelled', data: null });
    await expect(load().signInWithGoogle()).resolves.toBe(false);
    mockGoogle.signIn.mockRejectedValue({ code: 'CANCELLED' });
    await expect(load().signInWithGoogle()).resolves.toBe(false);
    expect(mockSignInWithIdToken).not.toHaveBeenCalled();
  });

  it('shows a clear message when Play services are missing', async () => {
    mockGoogle.signIn.mockRejectedValue({ code: 'NO_PS' });
    await expect(load().signInWithGoogle()).rejects.toThrow('Google Play services');
  });

  it('signs out of Google when Supabase rejects the token', async () => {
    mockGoogle.signIn.mockResolvedValue(success('a@example.com'));
    mockSignInWithIdToken.mockResolvedValue({ error: new Error('Provider is disabled') });
    await expect(load().signInWithGoogle()).rejects.toThrow('Provider is disabled');
    expect(mockGoogle.signOut).toHaveBeenCalled();
  });
});

describe('reauthenticateWithGoogle', () => {
  it('refreshes the session when the same account is chosen', async () => {
    mockGoogle.signIn.mockResolvedValue(success('Me@Example.com'));
    await expect(load().reauthenticateWithGoogle('me@example.com')).resolves.toBe(true);
    expect(mockSignInWithIdToken).toHaveBeenCalledTimes(1);
  });

  it('refuses a different Google account and never signs it in', async () => {
    mockGoogle.signIn.mockResolvedValue(success('someone-else@example.com'));
    await expect(load().reauthenticateWithGoogle('me@example.com')).rejects.toThrow('me@example.com');
    expect(mockSignInWithIdToken).not.toHaveBeenCalled();
  });
});
