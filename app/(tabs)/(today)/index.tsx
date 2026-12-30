// Thin Expo Router route. The Today screen lives in features/today/. It takes no props from the
// router: the real API and the real clock are its defaults.
import React from 'react';
import HomeScreen from '../../../features/today/HomeScreen';

export default function TodayRoute() {
  return <HomeScreen />;
}
