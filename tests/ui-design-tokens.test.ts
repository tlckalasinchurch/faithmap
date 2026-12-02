import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import tailwindConfig from '../tailwind.config';

/**
 * UI structure guard: the FaithMap palette lives in two places (CSS custom properties for
 * component classes, Tailwind theme for utilities). These tests keep them identical and make
 * sure every `fm-*` component class a screen uses is actually defined.
 */
const root = join(__dirname, '..');
const css = readFileSync(join(root, 'src/app/globals.css'), 'utf8');

function cssColorVars(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [, name, hex] of css.matchAll(/--fm-([a-z-]+):\s*(#[0-9a-fA-F]{6});/g)) {
    if (name && hex) out[name] = hex.toLowerCase();
  }
  return out;
}

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return tsxFiles(p);
    return p.endsWith('.tsx') ? [p] : [];
  });
}

describe('UI design tokens', () => {
  it('Tailwind fm colors match the --fm-* custom properties one for one', () => {
    const theme = (tailwindConfig.theme?.extend as { colors: { fm: Record<string, string> } }).colors.fm;
    const vars = cssColorVars();
    const twLower = Object.fromEntries(Object.entries(theme).map(([k, v]) => [k, v.toLowerCase()]));
    expect(twLower).toEqual(vars);
  });

  it('every fm-* component class used in a className is defined in globals.css', () => {
    const defined = new Set([...css.matchAll(/\.(fm-[a-z-]+)\b/g)].map((m) => m[1]));
    const tokenNames = new Set(Object.keys(cssColorVars()).map((k) => `fm-${k}`));
    const missing: string[] = [];
    for (const file of tsxFiles(join(root, 'src'))) {
      const src = readFileSync(file, 'utf8');
      for (const cls of src.matchAll(/className=\{?[`"]([^`"]*)[`"]/g)) {
        for (const token of (cls[1] ?? '').split(/\s+/)) {
          // Utilities like bg-fm-ink are Tailwind tokens; only bare fm-* names are component classes.
          if (/^fm-[a-z-]+$/.test(token) && !defined.has(token) && !tokenNames.has(token)) {
            missing.push(`${file.slice(root.length + 1)}: ${token}`);
          }
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('every icon a screen imports from @/components/icons is exported there, once', () => {
    const iconsSrc = readFileSync(join(root, 'src/components/icons.ts'), 'utf8');
    const list = iconsSrc.slice(iconsSrc.indexOf('export {') + 8, iconsSrc.indexOf('}', iconsSrc.indexOf('export {')));
    const exported = list.split(',').map((n) => n.trim()).filter(Boolean);
    expect(exported.length).toBe(new Set(exported).size);
    const missing: string[] = [];
    for (const file of tsxFiles(join(root, 'src'))) {
      const src = readFileSync(file, 'utf8');
      for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*'(?:@\/components\/icons|\.\.?\/icons)'/g)) {
        for (const raw of (m[1] ?? '').split(',')) {
          const name = raw.trim().split(/\s+as\s+/)[0];
          if (name && !exported.includes(name)) missing.push(`${file.slice(root.length + 1)}: ${name}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('no screen sets text below the 14px label tier (Thai tone marks need the room)', () => {
    const offenders: string[] = [];
    for (const file of tsxFiles(join(root, 'src'))) {
      const src = readFileSync(file, 'utf8');
      for (const m of src.matchAll(/(?<![\w-])text-(xs|\[(?:[0-9]|1[0-3])px\])(?![\w-])/g)) {
        offenders.push(`${file.slice(root.length + 1)}: ${m[0]}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('components use palette tokens, not raw hex colour classes', () => {
    const offenders: string[] = [];
    for (const file of tsxFiles(join(root, 'src'))) {
      const src = readFileSync(file, 'utf8');
      for (const m of src.matchAll(/[a-z]-\[#[0-9a-fA-F]{3,8}\]/g)) offenders.push(`${file.slice(root.length + 1)}: ${m[0]}`);
    }
    expect(offenders).toEqual([]);
  });
});
