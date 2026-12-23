import 'i18next';
import type { Translation } from './fr';

/** Every `t('…')` is checked while typing: a key without a text does not compile. */
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: Translation };
  }
}
