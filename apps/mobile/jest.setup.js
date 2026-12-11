/* global jest */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// Tests never talk to a real backend; env values only need to be well-formed.
process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key-test-anon-key';
// Gesture Handler ships its own Jest mocks for its native module and components.
require('react-native-gesture-handler/jestSetup');
// Reanimated and Worklets need native code that Jest can't load. Skeleton and
// BouncyScrollView are the only users, so a minimal stand-in for the APIs they call keeps
// component tests independent of native code.
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (component) => component },
    createAnimatedComponent: (component) => component,
    cancelAnimation: () => undefined,
    interpolate: (value) => value,
    scrollTo: () => undefined,
    useAnimatedRef: () => ({ current: null }),
    useAnimatedStyle: (fn) => fn(),
    useReducedMotion: () => true,
    useScrollOffset: () => ({ value: 0 }),
    useSharedValue: (value) => ({ value }),
    withRepeat: (value) => value,
    withSpring: (value) => value,
    withTiming: (value) => value,
  };
});
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn, ...args) => fn(...args),
}));
