import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { Language } from '../state/store.ts';
import en from './locales/en.json';
import es from './locales/es.json';
import ru from './locales/ru.json';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    keySeparator: false;
    resources: { translation: typeof en };
  }
}

export const i18n = i18next.createInstance();

void i18n.use(initReactI18next).init({
  lng: 'en',
  fallbackLng: 'en',
  // Keys contain dots, for example "notes.add".
  keySeparator: false,
  nsSeparator: false,
  interpolation: { escapeValue: false },
  resources: { en: { translation: en }, ru: { translation: ru }, es: { translation: es } },
  initAsync: false,
});

/** Changes all texts and the language of the page, which screen readers use. */
export function applyLanguage(language: Language): void {
  void i18n.changeLanguage(language);
  document.documentElement.lang = language;
}
