// Kithro is the default; an explicit query parameter keeps the previous logo available for comparison.
export function kithroLogoSelected(search: string): boolean {
  const selected = new URLSearchParams(search).get('logo');
  return selected !== 'aaspaas';
}
export function isKithroLogoPreview(): boolean {
  return kithroLogoSelected(window.location.search);
}
export function logoPreviewSuffix(search: string): string {
  const selected = new URLSearchParams(search).get('logo');
  return selected === 'kithro' || selected === 'aaspaas' ? `?logo=${selected}` : '';
}
export function currentLogoPreviewSuffix(): string {
  return typeof window === 'undefined' ? '' : logoPreviewSuffix(window.location.search);
}
