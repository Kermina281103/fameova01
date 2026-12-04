
export const REFRESH_TOKEN_KEY = 'famenova.rt';
const KEY = REFRESH_TOKEN_KEY;

export function readRefreshToken(): string | null {
  try {
    return sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function saveRefreshToken(token: string, remember: boolean): void {
  try {
    clearRefreshToken();
    (remember ? localStorage : sessionStorage).setItem(KEY, token);
  } catch {
    // storage blocked: the session works until the tab is closed or reloaded
  }
}

/** Keeps the same place (local/session) when the token is rotated by /refresh */
export function replaceRefreshToken(token: string): void {
  try {
    const inLocal = localStorage.getItem(KEY) !== null;
    clearRefreshToken();
    (inLocal ? localStorage : sessionStorage).setItem(KEY, token);
  } catch {
    /* storage blocked */
  }
}

export function clearRefreshToken(): void {
  try {
    localStorage.removeItem(KEY);
    sessionStorage.removeItem(KEY);
  } catch {
    /* storage blocked */
  }
}