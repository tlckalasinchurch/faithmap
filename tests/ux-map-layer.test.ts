import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveLayerFilter } from '@/lib/map-layer';

describe('map layer', () => {
  it('falls back to house groups only when the field points turn out to be empty or unloadable', () => {
    expect(resolveLayerFilter(null, 'loading', 0)).toBe('TEAM_G');
    expect(resolveLayerFilter(null, 'ready', 23)).toBe('TEAM_G');
    expect(resolveLayerFilter(null, 'ready', 0)).toBe('GROUPS');
    expect(resolveLayerFilter(null, 'failed', 0)).toBe('GROUPS');
  });
  it('never overrides a choice the person made, whenever the load finishes', () => {
    for (const state of ['loading', 'ready', 'failed'] as const) {
      expect(resolveLayerFilter('TEAM_G', state, 0)).toBe('TEAM_G');
      expect(resolveLayerFilter('ALL', state, 0)).toBe('ALL');
    }
  });
  it('the served MapLibre worker is the one from the installed package', () => {
    const file = 'maplibre-gl-worker.mjs';
    const served = readFileSync(path.join('public', 'maplibre', file));
    const installed = readFileSync(path.join('node_modules', 'maplibre-gl', 'dist', file));
    expect(served.equals(installed)).toBe(true);
  });
});
