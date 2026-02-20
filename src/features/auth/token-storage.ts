import type { SessionTokens } from './types';

const ACCESS_KEY = 'goal_bite_access_token';
const REFRESH_KEY = 'goal_bite_refresh_token';

let memoryTokens: SessionTokens | null = null;

async function getSecureStore(): Promise<{
  getItemAsync: (key: string) => Promise<string | null>;
  setItemAsync: (key: string, value: string) => Promise<void>;
  deleteItemAsync: (key: string) => Promise<void>;
} | null> {
  try {
    // Dynamic require keeps app runnable even when the package isn't installed yet.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-secure-store');
  } catch {
    return null;
  }
}

export async function loadTokens(): Promise<SessionTokens | null> {
  const secureStore = await getSecureStore();
  if (!secureStore) {
    return memoryTokens;
  }

  const [accessToken, refreshToken] = await Promise.all([
    secureStore.getItemAsync(ACCESS_KEY),
    secureStore.getItemAsync(REFRESH_KEY),
  ]);
  if (!accessToken || !refreshToken) {
    return null;
  }
  return { accessToken, refreshToken };
}

export async function saveTokens(tokens: SessionTokens): Promise<void> {
  memoryTokens = tokens;
  const secureStore = await getSecureStore();
  if (!secureStore) {
    return;
  }

  await Promise.all([
    secureStore.setItemAsync(ACCESS_KEY, tokens.accessToken),
    secureStore.setItemAsync(REFRESH_KEY, tokens.refreshToken),
  ]);
}

export async function clearTokens(): Promise<void> {
  memoryTokens = null;
  const secureStore = await getSecureStore();
  if (!secureStore) {
    return;
  }

  await Promise.all([
    secureStore.deleteItemAsync(ACCESS_KEY),
    secureStore.deleteItemAsync(REFRESH_KEY),
  ]);
}
