import { useEffect } from 'react';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { onSessionExpired } from '../src/api/client';

export default function RootLayout() {
  useEffect(() => {
    onSessionExpired(() => {
      router.replace('/login');
    });
    return () => {
      onSessionExpired(null);
    };
  }, []);

  return (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      <StatusBar style="auto" />
    </>
  );
}
