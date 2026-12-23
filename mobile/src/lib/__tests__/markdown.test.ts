import { describe, expect, it } from '@jest/globals';
import type { Tokens } from 'marked';
import { isSafeLink, listMarker, parseMarkdown, toPlainText } from '../markdown';

describe('toPlainText', () => {
  it('gives the words without the Markdown marks', () => {
    expect(toPlainText('## Acte *un*\n\nLéa est **seule** avec [le phare](https://exemple.fr) & la mer.')).toBe('Acte un\n\nLéa est seule avec le phare & la mer.');
  });

  it('keeps lists readable, nested ones included', () => {
    expect(toPlainText('- Léa\n  - gardienne\n  - seule\n- Marc\n\n1. Un\n2. Deux')).toBe('• Léa\n  • gardienne\n  • seule\n• Marc\n\n1. Un\n2. Deux');
  });

  it('keeps every line of a table, quote or code block', () => {
    expect(toPlainText('| Plan | Cadre |\n|---|---|\n| 1 | Large |')).toBe('Plan\tCadre\n1\tLarge');
    expect(toPlainText('> Il fait nuit.\n\n```\nINT. PHARE\n```')).toBe('Il fait nuit.\n\nINT. PHARE');
  });

  it('decodes entities and shows raw HTML as text', () => {
    expect(toPlainText('Tom &amp; Léa<br>Fin \\*')).toBe('Tom & Léa\nFin *');
    expect(toPlainText('')).toBe('');
  });
});

it('numbers a list from where it starts, and shows the boxes of a task list', () => {
  const list = (text: string) => parseMarkdown(text)[0] as Tokens.List;
  expect(listMarker(list('3. a\n4. b'), 1)).toBe('4.');
  expect(listMarker(list('- [x] a\n- [ ] b'), 0)).toBe('☑');
  expect(listMarker(list('- [x] a\n- [ ] b'), 1)).toBe('☐');
});

it('only opens pages and addresses', () => {
  expect(isSafeLink('https://exemple.fr')).toBe(true);
  expect(isSafeLink('mailto:lea@exemple.fr')).toBe(true);
  expect(isSafeLink('javascript:alert(1)')).toBe(false);
  expect(isSafeLink('scenaria://settings')).toBe(false);
});
