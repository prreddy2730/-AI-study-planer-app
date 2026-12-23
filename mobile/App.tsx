/**
 * AI Study Planner — React Native Android App
 * Root component: sets up gesture handling, safe area, theme-synced status bar, and navigation.
 */
import React from 'react';
import {StatusBar} from 'react-native';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {RootNavigator} from './src/navigation/RootNavigator';
import {useThemeColors} from './src/stores/themeStore';

function ThemedRoot() {
  const colors = useThemeColors();
  const isLight = colors.mode === 'light';
  return (
    <>
      <StatusBar
        barStyle={isLight ? 'dark-content' : 'light-content'}
        backgroundColor={colors.BG_DEEP}
      />
      <RootNavigator />
    </>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{flex: 1}}>
      <SafeAreaProvider>
        <ThemedRoot />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
