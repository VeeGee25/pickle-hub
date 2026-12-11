import { Alert } from 'react-native';
import { renderHook } from '@testing-library/react-native';
import { suspendedMessage, useRequireActive } from '../useRequireActive';

let mockSignedIn = true;
let mockStatus: string | undefined = 'active';
const mockSignIn = jest.fn();
const mockRefetch = jest.fn();

jest.mock('../useRequireAuth', () => ({
  useRequireAuth: () => (action: () => void) => (mockSignedIn ? action() : mockSignIn()),
}));
jest.mock('@/features/profile/hooks', () => ({
  useMyProfile: () => ({ data: mockStatus ? { status: mockStatus } : undefined, refetch: mockRefetch }),
}));

const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

beforeEach(() => {
  mockSignedIn = true;
  mockStatus = 'active';
  mockSignIn.mockReset();
  mockRefetch.mockReset();
  alertSpy.mockClear();
});

async function guard() {
  const { result } = await renderHook(() => useRequireActive());
  return result.current;
}

describe('useRequireActive', () => {
  it('runs the action for an active account', async () => {
    const run = jest.fn();
    (await guard())('make offers', run);
    expect(run).toHaveBeenCalledTimes(1);
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('sends guests to sign in without running the action', async () => {
    mockSignedIn = false;
    mockStatus = undefined;
    const run = jest.fn();
    (await guard())('chat', run);
    expect(mockSignIn).toHaveBeenCalledTimes(1);
    expect(run).not.toHaveBeenCalled();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('stops a suspended account with a pop-up and never starts the action', async () => {
    mockStatus = 'suspended';
    const run = jest.fn();
    (await guard())('sell items', run);
    expect(run).not.toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledWith('Account suspended', suspendedMessage('sell items'), [{ text: 'OK' }]);
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it('names the blocked action in the message', () => {
    expect(suspendedMessage('make offers')).toContain("you can't make offers right now");
  });
});
