// A local comparison only. The shipped production default remains Aaspaas.
export function kithroLogoSelected(search: string, development: boolean): boolean {
  const selected = new URLSearchParams(search).get('logo');
  return selected === 'kithro' || (development && selected !== 'aaspaas');
}
export function isKithroLogoPreview(): boolean {
  return kithroLogoSelected(window.location.search, import.meta.env.DEV);
}
export function logoPreviewSuffix(search: string): string {
  const selected = new URLSearchParams(search).get('logo');
  return selected === 'kithro' || selected === 'aaspaas' ? `?logo=${selected}` : '';
}
export function currentLogoPreviewSuffix(): string {
  return typeof window === 'undefined' ? '' : logoPreviewSuffix(window.location.search);
}
