import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import ts from 'typescript';
import { specificInterestCatalog, profileInputSchema } from '@aaspaas/contracts';
import { parseLanguage, translate } from '../i18n';
import { hindi } from '../locales/hi';
describe('English and Hindi interface', () => {
  it('uses only supported saved preferences and defaults to English', () => {
    expect(parseLanguage('hi')).toBe('hi');
    for (const value of [null, 'en', 'Hindi', 'hi-IN', 'unknown'])
      expect(parseLanguage(value)).toBe('en');
  });
  it('keeps English text and whitespace stable and translates normalized keys', () => {
    expect(translate('en', 'Your profile')).toBe('Your profile');
    expect(translate('en', ' You: ')).toBe(' You: ');
    expect(translate('hi', 'Your profile')).toBe('आपकी प्रोफ़ाइल');
    expect(translate('hi', '  Your profile  ')).toBe('  आपकी प्रोफ़ाइल  ');
    for (const key of ['An unknown server error', 'toString', '__proto__'])
      expect(translate('hi', key)).toBe(key);
  });
  it('inserts names/counts without recursively translating or interpreting their content', () => {
    expect(translate('hi', 'Options for {name}', { name: 'Study {other}' })).toBe(
      'Study {other} के विकल्प',
    );
    expect(translate('en', 'Report {name}', { name: 'SSC की तैयारी' })).toBe(
      'Report SSC की तैयारी',
    );
    expect(translate('hi', 'Report {name}', { name: '<b>QA name</b>' })).toBe(
      '<b>QA name</b> की रिपोर्ट करें',
    );
  });
  it('keeps catalog IDs and saved profile fields canonical while exposing matching Hindi search labels', () => {
    for (const item of specificInterestCatalog) {
      expect(translate('hi', item.label)).toBe(item.labelHi);
      expect(translate('en', item.label)).toBe(item.label);
      expect(
        profileInputSchema.safeParse({
          displayName: 'QA Hindi User',
          locality: 'मेरा गाँव',
          district: 'Bijnor',
          interests: [item.category],
          specificInterests: [item.id],
        }).success,
      ).toBe(true);
    }
  });
  it('provides Hindi for every statically translated interface label', () => {
    const root = new URL('../', import.meta.url);
    const files = [
      'App.tsx',
      'GroupsWorkspace.tsx',
      ...readdirSync(new URL('components/', root))
        .filter((f) => f.endsWith('.tsx'))
        .map((f) => 'components/' + f),
    ];
    const missing = new Set<string>();
    for (const file of files) {
      const source = ts.createSourceFile(
        file,
        readFileSync(new URL(file, root), 'utf8'),
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX,
      );
      function visit(node: ts.Node) {
        if (
          ts.isCallExpression(node) &&
          node.expression.getText(source) === 't' &&
          node.arguments[0] &&
          ts.isStringLiteral(node.arguments[0])
        ) {
          const key = node.arguments[0].text.replace(/\s+/g, ' ').trim();
          if (/[A-Za-z]/.test(key) && !Object.hasOwn(hindi, key)) missing.add(key);
        }
        ts.forEachChild(node, visit);
      }
      visit(source);
    }
    expect([...missing]).toEqual([]);
  });
  it('keeps destructive confirmation and safety instructions explicit in Hindi', () => {
    expect(translate('hi', 'Type DELETE to confirm')).toContain('DELETE');
    expect(
      translate(
        'hi',
        'Groups you created will be deleted, including everyone’s messages in those groups.',
      ),
    ).toContain('सभी लोगों के मैसेज');
    expect(
      translate(
        'hi',
        'Aaspaas is currently for people aged 18 or older. Enter your date of birth.',
      ),
    ).toContain('18');
  });
});
