// A screen that calls fetch() itself sends no CSRF header, so every write it makes is refused (403).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..', 'src', 'components');
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? files(full) : /\.tsx?$/.test(name) ? [full] : [];
  });

describe('screens call the API through apiRequest', () => {
  it('no component calls fetch() on /api/ directly', () => {
    const offenders = files(root)
      .filter((f) => /\bfetch\(\s*[`'"]\/api\//.test(readFileSync(f, 'utf8')))
      .map((f) => path.relative(root, f));
    expect(offenders).toEqual([]);
  });
});
