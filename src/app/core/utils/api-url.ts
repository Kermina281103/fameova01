import { environment } from '../../../environments/environment';

/** https://localhost:7215  (the API host, without /api) */
const API_ORIGIN = environment.apiUrl.replace(/\/api\/?$/, '');

/**
 * Some backend fields are relative paths ("/Images/Prescriptions/x.jpg").
 * Turns them into a full URL on the API host. Full URLs are returned unchanged.
 */
export function absoluteApiUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^(https?:\/\/|data:|blob:)/i.test(path)) return path;
  return `${API_ORIGIN}${path.startsWith('/') ? '' : '/'}${path}`;
}

/** PDF uploads are shown as a link, images as a picture */
export function isPdf(url: string | null | undefined): boolean {
  return !!url && /\.pdf($|[?#])/i.test(url);
}
