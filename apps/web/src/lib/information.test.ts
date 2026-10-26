import { describe, expect, it } from 'vitest';
import { informationPages } from '../data/information';
import { informationPageId } from './information-route';
import { operatorName, supportEmail } from '../components/InformationLinks';
describe('public help and policy previews', () => {
  it('supports direct URLs and rejects inherited/unknown routes', () => {
    for (const id of Object.keys(informationPages)) {
      expect(informationPageId('/' + id)).toBe(id);
      expect(informationPageId('/' + id + '/')).toBe(id);
    }
    for (const path of ['/', '/toString', '/__proto__', '/privacy/unrelated'])
      expect(informationPageId(path)).toBe(null);
  });
  it('provides matching English/Hindi information without unfinished identity placeholders', () => {
    expect(operatorName).toBe('Deepak Kumar');
    expect(supportEmail).toBe('aaspaas.hello@gmail.com');
    for (const page of Object.values(informationPages)) {
      for (const section of page.sections) {
        expect(section.title[0]).toBeTruthy();
        expect(section.title[1]).toMatch(/[\u0900-\u097F]/);
        for (const paragraph of section.paragraphs) {
          expect(paragraph[0]).not.toMatch(/\[CONFIRM/);
          expect(paragraph[1]).toMatch(/[\u0900-\u097F]/);
        }
      }
    }
  });
});
