import { useTranslation } from '../i18n';
export function ListPlaceholder({ label }: { label: string }) {
  const { t } = useTranslation();
  return (
    <div className="list-placeholder" role="status" aria-label={t(label)}>
      <span className="sr-only">{t(label)}</span>
      {[0, 1, 2].map((row) => (
        <div key={row} className="placeholder-row" aria-hidden="true">
          <span className="placeholder-avatar" />
          <span className="placeholder-copy">
            <span />
            <span />
          </span>
          <span className="placeholder-action" />
        </div>
      ))}
    </div>
  );
}
