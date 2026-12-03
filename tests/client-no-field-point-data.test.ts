import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// The data file holds real names and phone numbers. Anything a browser bundle can reach
// must get them from the authorized API instead of importing the file.
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sources(path.join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(dir, e.name)] : []
  );
}

describe('field point personal data stays on the server', () => {
  it('is imported only by server modules', () => {
    const offenders = sources('src')
      .filter((f) => !f.split(path.sep).join('/').startsWith('src/server/'))
      .filter((f) => /from\s+['"][^'"]*kalasin-field-points['"]|import\(\s*['"][^'"]*kalasin-field-points/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
