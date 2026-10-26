import type { InformationPageId } from '../data/information';
export function informationPageId(pathname: string): InformationPageId | null {
  const path = pathname.replace(/\/$/, '').slice(1);
  return ['help', 'privacy', 'terms', 'community-guidelines'].includes(path)
    ? (path as InformationPageId)
    : null;
}
