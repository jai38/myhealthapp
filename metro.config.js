// Metro config. The one change from Expo's default: a production bundle (release APK or AAB, EAS build, web
// export) leaves out the dev-only preview and gallery routes under app/dev, so their fixtures and screens
// are not shipped at all, not only guarded by __DEV__ (review S01). The dev server (NODE_ENV=development)
// keeps them for previews and screenshots.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

if (process.env.NODE_ENV === 'production') {
  const existing = config.resolver.blockList;
  const devRoutes = /[\\/]app[\\/]dev[\\/].*/;
  config.resolver.blockList = existing ? [].concat(existing, devRoutes) : devRoutes;
}

module.exports = config;
