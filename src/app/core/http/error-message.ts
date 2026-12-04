import { TranslationKey } from '../i18n/translations';
import { ApiError } from './api-error';

/** Picks the right translated message for an error coming from a service */
export function errorMessageKey(error: unknown): TranslationKey {
  if (error instanceof ApiError && error.isNetworkError) {
    return 'common.serverDown' as TranslationKey;
  }
  return 'common.genericError' as TranslationKey;
}