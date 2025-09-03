import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import fr from './locales/fr/translation.json';
import en from './locales/en/translation.json';

// Determine initial language from localStorage if present
const initialLng = (typeof window !== 'undefined' && window.localStorage?.getItem('locale')) || 'fr';

void i18n
  .use(initReactI18next)
  .init({
    resources: {
      fr: { translation: fr },
      en: { translation: en },
    },
    lng: initialLng,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    detection: undefined,
  });

// Reflect language on <html lang="...">
if (typeof document !== 'undefined') {
  document.documentElement.lang = initialLng;
}

export default i18n;
