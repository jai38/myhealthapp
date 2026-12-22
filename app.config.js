// App identity per backend. Prod builds are "Ayoreni" (com.ayoreni.app). Dev builds
// (EXPO_PUBLIC_APP_ENV=dev, set by the "dev" profile in eas.json) are a separate app,
// "Ayoreni Dev" (com.ayoreni.app.dev), so both can be installed on one phone and a dev
// install never replaces the real app.
module.exports = ({ config }) => {
  const isDev = (process.env.EXPO_PUBLIC_APP_ENV || '').trim().toLowerCase() === 'dev';

  const identity = isDev
    ? {
        name: `${config.name} Dev`,
        scheme: `${config.scheme}-dev`,
        ios: { ...config.ios, bundleIdentifier: `${config.ios.bundleIdentifier}.dev` },
        android: { ...config.android, package: `${config.android.package}.dev` },
      }
    : {};

  // The Sentry plugin adds a source-map upload step that needs SENTRY_AUTH_TOKEN, a build-time secret.
  // It is added only when the build has that token, so builds without it are unchanged. The token is
  // read from the environment and never written to the config or the bundle.
  const sentryPlugins = process.env.SENTRY_AUTH_TOKEN ? ['@sentry/react-native/expo'] : [];

  // Release builds made with local Gradle (release-android.yml) take the Play versionCode from
  // ANDROID_VERSION_CODE. EAS builds use eas.json "appVersionSource": "remote" and ignore it.
  const versionCode = Number.parseInt(process.env.ANDROID_VERSION_CODE || '', 10);
  const androidVersion = Number.isInteger(versionCode) && versionCode > 0 ? { versionCode } : {};

  return {
    ...config,
    ...identity,
    android: { ...config.android, ...identity.android, ...androidVersion },
    plugins: [...(config.plugins || []), ...sentryPlugins],
    experiments: {
      ...config.experiments,
      // baseUrl is only set when building for web with subpath hosting (e.g. GitHub Pages).
      // On native Android/iOS, baseUrl must remain undefined so routes are resolved from root ('/').
      baseUrl: process.env.EXPO_BASE_URL || undefined,
    },
  };
};
