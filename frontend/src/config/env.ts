const rawApiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';

export const env = {
  apiUrl: rawApiUrl.replace(/\/+$/, ''),
} as const;
