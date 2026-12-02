import { describe, expect, it } from 'vitest';
import { buildNavItems, resolveTab, type NavActor } from '@/components/shell/nav';

const none: NavActor = {
  systemRole: 'standard_user',
  bodyLeaderBodyIds: [],
  groupLeaderGroupIds: [],
  supervisorGroupIds: [],
};
const groupLeader: NavActor = { ...none, groupLeaderGroupIds: ['g1'] };
const supervisor: NavActor = { ...none, supervisorGroupIds: ['g1'] };
const bodyLeader: NavActor = { ...none, bodyLeaderBodyIds: ['b1'] };
const missionLeader: NavActor = { ...none, systemRole: 'mission_leader' };
const admin: NavActor = { ...none, systemRole: 'admin' };
const superAdmin: NavActor = { ...none, systemRole: 'super_admin' };

const ids = (actor: NavActor, blocked = 0) => buildNavItems(actor, blocked).map((i) => i.id);
const bar = (actor: NavActor) =>
  buildNavItems(actor, 0)
    .filter((i) => i.inBottomBar)
    .map((i) => i.id);

describe('app shell navigation is built from what each person is responsible for (FM-13 §3)', () => {
  it('gives a Group Leader only the screens for reporting and their own members', () => {
    expect(ids(groupLeader)).toEqual(['dashboard', 'report', 'pastoral']);
  });

  it('gives a Supervisor review and read-only group reports, not report writing or approval wording', () => {
    expect(ids(supervisor)).toEqual(['dashboard', 'approvals', 'pastoral', 'report']);
    const review = buildNavItems(supervisor, 0).find((i) => i.id === 'approvals');
    expect(review?.label).toBe('ตรวจรายงาน');
    expect(review?.shortLabel).toBe('ตรวจ');
  });

  it('gives a Body Leader approval, the brief, the map, members, group reports, assignments and import', () => {
    expect(ids(bodyLeader)).toEqual([
      'dashboard',
      'approvals',
      'brief',
      'map',
      'pastoral',
      'report',
      'governance',
      'ingestion',
    ]);
    expect(buildNavItems(bodyLeader, 0).find((i) => i.id === 'approvals')?.label).toBe('ตรวจ/อนุมัติ');
  });

  it('gives Mission Leadership a read-only overview: no report writing, approval, assignments or import (CD-06)', () => {
    expect(ids(missionLeader)).toEqual(['dashboard', 'brief', 'map', 'pastoral', 'report']);
  });

  it('gives admins the blocked-report work and read-only group reports, not report writing (CD-02)', () => {
    for (const actor of [admin, superAdmin]) {
      expect(ids(actor)).toEqual([
        'dashboard',
        'approvals',
        'brief',
        'map',
        'pastoral',
        'report',
        'governance',
        'ingestion',
      ]);
      const blocked = buildNavItems(actor, 0).find((i) => i.id === 'approvals');
      expect(blocked?.label).toBe('รายงานติดปัญหา');
      expect(blocked?.shortLabel).toBe('ติดปัญหา');
    }
  });

  it('merges the screens of every responsibility a person holds, without duplicates', () => {
    expect(ids({ ...groupLeader, supervisorGroupIds: ['g2'] })).toEqual([
      'dashboard',
      'approvals',
      'report',
      'pastoral',
    ]);
    const leaderAndBody = ids({ ...groupLeader, bodyLeaderBodyIds: ['b1'] });
    expect(leaderAndBody).toContain('report');
    expect(leaderAndBody).toContain('approvals');
    expect(new Set(leaderAndBody).size).toBe(leaderAndBody.length);
  });

  it('names the report screen for the work: writing for Group Leaders, reading for everyone else', () => {
    const writer = buildNavItems(groupLeader, 0).find((i) => i.id === 'report');
    expect([writer?.label, writer?.shortLabel]).toEqual(['ส่งรายงาน 3 ขั้น', 'ส่งรายงาน']);
    for (const actor of [supervisor, bodyLeader, missionLeader, admin]) {
      const reader = buildNavItems(actor, 0).find((i) => i.id === 'report');
      expect([reader?.label, reader?.shortLabel]).toEqual(['รายงานกลุ่ม', 'รายงาน']);
    }
  });

  it('shows only the overview to a signed-in user with no responsibility yet', () => {
    expect(ids(none)).toEqual(['dashboard']);
  });

  it('shows the blocked count on the approvals item when there is one', () => {
    expect(buildNavItems(bodyLeader, 3).find((i) => i.id === 'approvals')?.label).toBe('ตรวจ/อนุมัติ (3)');
    expect(buildNavItems(admin, 2).find((i) => i.id === 'approvals')?.label).toBe('รายงานติดปัญหา (2)');
  });

  it('puts at most five screens in the mobile bottom bar, in priority order', () => {
    expect(bar(groupLeader)).toEqual(['dashboard', 'report', 'pastoral']);
    expect(bar(bodyLeader)).toEqual(['dashboard', 'approvals', 'brief', 'map', 'pastoral']);
    for (const actor of [none, groupLeader, supervisor, bodyLeader, missionLeader, admin]) {
      expect(bar(actor).length).toBeLessThanOrEqual(5);
    }
  });

  it('falls back to the overview for an unknown or not-offered ?tab= value', () => {
    const items = buildNavItems(groupLeader, 0);
    expect(resolveTab('report', items)).toBe('report');
    expect(resolveTab('approvals', items)).toBe('dashboard');
    expect(resolveTab('ingestion', items)).toBe('dashboard');
    expect(resolveTab('nonsense', items)).toBe('dashboard');
    expect(resolveTab(null, items)).toBe('dashboard');
  });
});
