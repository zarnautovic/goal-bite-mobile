import { Redirect, Stack } from 'expo-router';

import { useAuth } from '@/src/features/auth/auth-context';

export default function AuthLayout() {
  const { bootstrapped, isAuthenticated } = useAuth();

  if (!bootstrapped) {
    return null;
  }
  if (isAuthenticated) {
    return <Redirect href="/(app)/(tabs)/home" />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
    </Stack>
  );
}
