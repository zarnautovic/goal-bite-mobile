const fallbackAPIBaseURL = 'http://localhost:8080';

export function getAPIBaseURL(): string {
  const raw = (process.env.EXPO_PUBLIC_API_BASE_URL ?? fallbackAPIBaseURL).trim();
  return raw.replace(/\/+$/, '');
}
