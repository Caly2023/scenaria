import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fr } from '../fr';
import { en } from '../en';

const flatten = (node: object, prefix = ''): string[] =>
  Object.entries(node).flatMap(([key, value]) =>
    value && typeof value === 'object' ? flatten(value, `${prefix}${key}.`) : [`${prefix}${key}`],
  );

const frKeys = flatten(fr.translation);
const enKeys = flatten(en.translation);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'locales' || name === '__tests__' ? [] : sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('locales', () => {
  it('has the same keys in French and English', () => {
    expect(enKeys.filter((key) => !frKeys.includes(key))).toEqual([]);
    expect(frKeys.filter((key) => !enKeys.includes(key))).toEqual([]);
  });

  it('has no empty string', () => {
    const empty = (dict: object) => flatten(dict).filter((key) => key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], dict) === '');
    expect(empty(fr.translation)).toEqual([]);
    expect(empty(en.translation)).toEqual([]);
  });

  it('defines every key the components ask for by name', () => {
    const known = new Set(frKeys);
    const missing = new Set<string>();
    for (const file of sourceFiles(join(__dirname, '../../components'))) {
      for (const match of readFileSync(file, 'utf8').matchAll(/\bt\(\s*'([a-zA-Z0-9_.]+)'/g)) {
        if (!known.has(match[1])) missing.add(`${match[1]} (${file.split('/components/')[1]})`);
      }
    }
    expect([...missing]).toEqual([]);
  });
});
