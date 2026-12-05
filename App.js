// App.js — SessionsProvider → l'écran du glissement (accueil ↔ limit / focus).
import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionsProvider } from './src/engine/SessionsProvider';
import SignatureScreen from './src/ui/SignatureScreen';
import { colors } from './src/ui/tokens';

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.cream }}>
      <SafeAreaProvider>
        <SessionsProvider>
          <SignatureScreen />
        </SessionsProvider>
        <StatusBar style="dark" />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
