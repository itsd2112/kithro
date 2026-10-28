import { describe, expect, it } from 'vitest';
import { kithroLogoSelected, logoPreviewSuffix } from './logo-preview';

describe('reversible logo preview', () => {
  it('defaults to Kithro locally and in production', () => {
    expect(kithroLogoSelected('')).toBe(true);
    expect(kithroLogoSelected('?logo=aaspaas')).toBe(false);
    expect(kithroLogoSelected('?logo=kithro')).toBe(true);
  });
  it('preserves only the explicit logo choice when opening information pages', () => {
    expect(logoPreviewSuffix('?logo=aaspaas&other=x')).toBe('?logo=aaspaas');
    expect(logoPreviewSuffix('?logo=kithro')).toBe('?logo=kithro');
    expect(logoPreviewSuffix('?logo=other')).toBe('');
    expect(logoPreviewSuffix('')).toBe('');
  });
});
