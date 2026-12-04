export type LayerFilter = 'ALL' | 'GROUPS' | 'TEAM_G';

/**
 * The field-point layer leads, but an empty or unloadable one falls back to the house groups so the
 * map never opens blank. A choice the person made (not null) always wins.
 */
export function resolveLayerFilter(
  choice: LayerFilter | null,
  pointsState: 'loading' | 'ready' | 'failed',
  pointCount: number
): LayerFilter {
  if (choice) return choice;
  if (pointsState === 'loading') return 'TEAM_G';
  return pointCount > 0 ? 'TEAM_G' : 'GROUPS';
}
