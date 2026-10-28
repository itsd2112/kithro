import { describe, expect, it } from 'vitest';
import { kithroLogoSelected, logoPreviewSuffix } from './logo-preview';

describe('reversible logo preview', () => {
  it('defaults to Kithro locally and Aaspaas in production', () => {
    expect(kithroLogoSelected('', true)).toBe(true);
    expect(kithroLogoSelected('', false)).toBe(false);
    expect(kithroLogoSelected('?logo=aaspaas', true)).toBe(false);
    expect(kithroLogoSelected('?logo=kithro', false)).toBe(true);
  });
  it('preserves only the explicit logo choice when opening information pages', () => {
    expect(logoPreviewSuffix('?logo=aaspaas&other=x')).toBe('?logo=aaspaas');
    expect(logoPreviewSuffix('?logo=kithro')).toBe('?logo=kithro');
    expect(logoPreviewSuffix('?logo=other')).toBe('');
    expect(logoPreviewSuffix('')).toBe('');
  });
});
