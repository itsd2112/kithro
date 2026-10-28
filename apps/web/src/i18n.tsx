import {
  createContext,
  useContext,
  useState,
  useEffect,
  useLayoutEffect,
  useMemo,
  type ReactNode,
} from 'react';
import { hindi } from './locales/hi';
import { isKithroLogoPreview } from './lib/logo-preview';
export type Language = 'en' | 'hi';
export const languageStorageKey = 'aaspaas.language';
export function parseLanguage(value: string | null): Language {
  return value === 'hi' ? 'hi' : 'en';
}
export function translate(
  language: Language,
  key: string,
  values: Record<string, string | number> = {},
) {
  const normalized = key.replace(/\s+/g, ' ').trim();
  const translated =
    language === 'hi' && Object.hasOwn(hindi, normalized) ? hindi[normalized] : undefined;
  const text =
    translated === undefined
      ? key
      : (key.match(/^\s*/)?.[0] ?? '') + translated + (key.match(/\s*$/)?.[0] ?? '');
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(values, name) ? String(values[name]) : match,
  );
}
function savedLanguage() {
  try {
    return parseLanguage(localStorage.getItem(languageStorageKey));
  } catch {
    return 'en' as const;
  }
}
type TranslationState = {
  language: Language;
  locale: string;
  setLanguage: (language: Language) => void;
  t: (key: string, values?: Record<string, string | number>) => string;
};
const LanguageContext = createContext<TranslationState>({
  language: 'en' as Language,
  locale: 'en-IN',
  setLanguage: () => {},
  t: (key: string, values?: Record<string, string | number>) => translate('en', key, values),
});
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(savedLanguage);
  useLayoutEffect(() => {
    document.documentElement.lang = language;
    document.title = isKithroLogoPreview()
      ? language === 'hi'
        ? 'किथरो · आपके जैसे लोग। और करीब।'
        : 'Kithro · Your kind of people. Closer.'
      : language === 'hi'
        ? 'आसपास · आपके जैसे लोग। और करीब।'
        : 'Aaspaas · Your kind of people. Closer.';
  }, [language]);
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === languageStorageKey || e.key === null) setLanguageState(savedLanguage());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  const value = useMemo(
    () => ({
      language,
      locale: language === 'hi' ? 'hi-IN' : 'en-IN',
      setLanguage: (next: Language) => {
        setLanguageState(next);
        try {
          localStorage.setItem(languageStorageKey, next);
        } catch {
          /* The choice still works during this visit. */
        }
      },
      t: (key: string, values?: Record<string, string | number>) =>
        translate(language, key, values),
    }),
    [language],
  );
  return <LanguageContext value={value}>{children}</LanguageContext>;
}
export const useTranslation = () => useContext(LanguageContext);
