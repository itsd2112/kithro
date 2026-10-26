import { Languages } from 'lucide-react';
import { useTranslation, type Language } from '../i18n';
export function LanguageSelector({ compact = false }: { compact?: boolean }) {
  const { language, setLanguage, t } = useTranslation();
  return (
    <label className={`language-selector ${compact ? 'is-compact' : ''}`}>
      <Languages size={16} aria-hidden="true" />
      <span className="sr-only">{t('Language')}</span>
      <select
        aria-label={t('Language')}
        value={language}
        onChange={(e) => setLanguage(e.target.value as Language)}
      >
        <option value="en" lang="en">
          English
        </option>
        <option value="hi" lang="hi">
          हिंदी
        </option>
      </select>
    </label>
  );
}
