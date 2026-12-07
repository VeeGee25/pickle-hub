/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  setupFiles: ['<rootDir>/jest.setup.js'],
  // Transform ESM/TS shipped by RN libraries and our workspace package.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|expo-router|react-navigation|@react-navigation/.*|nativewind|react-native-css-interop|@picklehub/.*|@supabase/.*))',
  ],
  testPathIgnorePatterns: ['/node_modules/', '/.expo/'],
};
