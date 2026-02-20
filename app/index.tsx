import { Redirect } from 'expo-router';

import { useAuth } from '@/src/features/auth/auth-context';

export default function IndexScreen() {
  const { bootstrapped, isAuthenticated } = useAuth();

  if (!bootstrapped) {
    return null;
  }

  if (isAuthenticated) {
    return <Redirect href="/(app)/(tabs)/home" />;
  }
  return <Redirect href="/(auth)/login" />;
}
