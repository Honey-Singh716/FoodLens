/**
 * Backend base URL. Set EXPO_PUBLIC_API_URL in .env for physical-device testing,
 * e.g. EXPO_PUBLIC_API_URL=http://192.168.1.5:5000
 * Find your LAN IP with `ipconfig` (IPv4 Address). Never put secrets here —
 * EXPO_PUBLIC_* values ship inside the app bundle.
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') || null;

export function apiUrl(path: string) {
  return API_URL ? `${API_URL}${path}` : null;
}
