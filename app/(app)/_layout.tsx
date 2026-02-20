import { Redirect, Stack } from 'expo-router';

import { useAuth } from '@/src/features/auth/auth-context';

export default function AppLayout() {
  const { bootstrapped, isAuthenticated } = useAuth();

  if (!bootstrapped) {
    return null;
  }
  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}
