// App.js — page blanche de la signature : un écran crème, rien d'autre.
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionsProvider } from './src/engine/SessionsProvider';

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <SessionsProvider>
          <View style={styles.screen} testID="signature-root" />
        </SessionsProvider>
        <StatusBar style="dark" />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4EFE7' },
  screen: { flex: 1, backgroundColor: '#F4EFE7' },
});
