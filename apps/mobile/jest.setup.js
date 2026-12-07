/* global jest */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// Tests never talk to a real backend; env values only need to be well-formed.
process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key-test-anon-key';
// Reanimated needs native worklets that Jest can't load. Only Skeleton uses it, so a
// minimal stand-in for the APIs it calls keeps component tests independent of native code.
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View },
    cancelAnimation: () => undefined,
    useAnimatedStyle: (fn) => fn(),
    useReducedMotion: () => true,
    useSharedValue: (value) => ({ value }),
    withRepeat: (value) => value,
    withTiming: (value) => value,
  };
});
