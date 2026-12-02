import { describe, expect, it } from 'vitest';
import { buildNavItems, resolveTab } from '@/components/shell/nav';

const standard = { systemRole: 'standard_user' as const, bodyLeaderBodyIds: [] as string[] };

describe('app shell navigation', () => {
  it('lists the seven shared screens for every signed-in user', () => {
    expect(buildNavItems(standard, 0).map((i) => i.id)).toEqual([
      'dashboard',
      'report',
      'approvals',
      'brief',
      'map',
      'pastoral',
      'governance',
    ]);
  });

  it('adds data import for admins and Body Leaders only', () => {
    expect(buildNavItems({ systemRole: 'admin', bodyLeaderBodyIds: [] }, 0).at(-1)?.id).toBe('ingestion');
    expect(buildNavItems({ systemRole: 'super_admin', bodyLeaderBodyIds: [] }, 0).at(-1)?.id).toBe('ingestion');
    expect(buildNavItems({ ...standard, bodyLeaderBodyIds: ['b1'] }, 0).at(-1)?.id).toBe('ingestion');
    expect(buildNavItems({ systemRole: 'mission_leader', bodyLeaderBodyIds: [] }, 0).some((i) => i.id === 'ingestion')).toBe(false);
  });

  it('shows the blocked count on the approvals item', () => {
    expect(buildNavItems(standard, 3).find((i) => i.id === 'approvals')?.label).toBe('ตรวจ/อนุมัติ (3)');
    expect(buildNavItems(standard, 0).find((i) => i.id === 'approvals')?.label).toBe('ตรวจ/อนุมัติ');
  });

  it('marks exactly five screens for the mobile bottom bar', () => {
    expect(buildNavItems(standard, 0).filter((i) => i.inBottomBar).map((i) => i.id)).toEqual([
      'dashboard',
      'report',
      'approvals',
      'brief',
      'map',
    ]);
  });

  it('falls back to the dashboard for an unknown or not-permitted ?tab= value', () => {
    const items = buildNavItems(standard, 0);
    expect(resolveTab('brief', items)).toBe('brief');
    expect(resolveTab('nonsense', items)).toBe('dashboard');
    expect(resolveTab('ingestion', items)).toBe('dashboard');
    expect(resolveTab(null, items)).toBe('dashboard');
  });
});
