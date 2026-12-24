import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Render tests (test/render/**): React Native Testing Library over a test-only `react-native`
// stand-in. See test/render/support/react-native.tsx for why it is not react-native-web.
export default defineConfig({
  define: {
    __DEV__: 'true',
  },
  test: {
    name: 'render',
    // Tests that draw many screens take about 0.6 s here and several times that on a loaded CI runner, where Vitest's
    // 5 s default timed them out. Assertions are unchanged; a test that really hangs still fails.
    testTimeout: 20_000,
    hookTimeout: 20_000,
    environment: 'node',
    // RNTL registers its matchers and its after-each cleanup on the global `expect`/`afterEach`.
    globals: true,
    // The Today fixtures are Asia/Kolkata days; the phone's zone is the zone Today asks for.
    env: { TZ: 'Asia/Kolkata' },
    include: ['test/render/**/*.test.{ts,tsx}'],
    setupFiles: ['test/render/support/require-hook.ts', 'test/render/support/setup.tsx'],
  },
  resolve: {
    alias: {
      'expo-secure-store': path.resolve(__dirname, 'test/support/expo-secure-store.ts'),
      'expo-crypto': path.resolve(__dirname, 'test/support/expo-crypto.ts'),
      'expo-local-authentication': path.resolve(__dirname, 'test/support/expo-local-authentication.ts'),
      'expo-clipboard': path.resolve(__dirname, 'test/support/expo-clipboard.ts'),
      'expo-device': path.resolve(__dirname, 'test/support/expo-device.ts'),
      'expo-screen-capture': path.resolve(__dirname, 'test/support/expo-screen-capture.ts'),
      'expo-keep-awake': path.resolve(__dirname, 'test/support/expo-keep-awake.ts'),
      'expo-quick-actions': path.resolve(__dirname, 'test/support/expo-quick-actions.ts'),
      'react-native': path.resolve(__dirname, 'test/render/support/react-native.tsx'),
    },
  },
});
