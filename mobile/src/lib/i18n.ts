import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';
import type { InterfaceLanguage } from '@shared/api';
import { keepPunctuationAttached } from '@shared/questionnaire';
import { fr } from '@/locales/fr';
import { en } from '@/locales/en';
import { readJson, writeJson } from './storage';

/** 'system' follows the phone's language (French unless it prefers English). */
export type LanguageSetting = 'system' | InterfaceLanguage;

const LANGUAGE_KEY = 'scenaria:language';

const i18n = createInstance();

function systemLanguage(): InterfaceLanguage {
  const code = getLocales()[0]?.languageCode;
  return code === 'en' ? 'en' : 'fr';
}

export function languageSetting(): LanguageSetting {
  return readJson<LanguageSetting>(LANGUAGE_KEY) ?? 'system';
}

function resolve(setting: LanguageSetting): InterfaceLanguage {
  return setting === 'system' ? systemLanguage() : setting;
}

export function setLanguage(setting: LanguageSetting): void {
  writeJson(LANGUAGE_KEY, setting === 'system' ? null : setting);
  void i18n.changeLanguage(resolve(setting));
}

/** The language the assistant should answer in. */
export function interfaceLanguage(): InterfaceLanguage {
  return i18n.resolvedLanguage === 'en' ? 'en' : 'fr';
}

/** French punctuation: « ? », « : » or a closing quote never starts a line. */
const punctuation = { type: 'postProcessor' as const, name: 'punctuation', process: (text: string) => keepPunctuationAttached(text) };

void i18n.use(punctuation).use(initReactI18next).init({
  resources: { fr: { translation: fr }, en: { translation: en } },
  lng: resolve(languageSetting()),
  fallbackLng: 'fr',
  interpolation: { escapeValue: false },
  returnNull: false,
  postProcess: [punctuation.name],
});

export default i18n;
