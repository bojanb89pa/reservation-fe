import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en';
import sr from './locales/sr';
import { initialLanguage } from './languages';

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    sr: { translation: sr },
  },
  lng: initialLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;
