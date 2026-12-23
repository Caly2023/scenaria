import { expect, it } from '@jest/globals';
import { en } from '../en';
import { fr } from '../fr';

const flatten = (node: object, prefix = ''): [string, string][] =>
  Object.entries(node).flatMap(([key, value]: [string, string | object]) => (typeof value === 'string' ? [[prefix + key, value]] : flatten(value, `${prefix}${key}.`)));

// The keys themselves are checked by TypeScript (../i18next.d.ts).
it('says the same things in both languages, with proper typography', () => {
  const english = new Map(flatten(en));
  const variables = (text = '') => (text.match(/\{\{\w+\}\}/g) ?? []).sort();
  for (const [key, text] of flatten(fr)) {
    expect({ key, variables: variables(english.get(key)) }).toEqual({ key, variables: variables(text) });
    expect(`${text}${english.get(key)}`).not.toMatch(/'|\.\.\./);
  }
});
