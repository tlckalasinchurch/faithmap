'use client';

import { shortName, thaiLabel } from '@/lib/thai-labels';
import { PageHeader } from './ui/PageHeader';
import { useState } from 'react';
import {
  ArrowRightLeft,
  ShieldCheck,
  UserCog,
  UserPlus,
} from '@/components/icons';
import { apiRequest } from '@/lib/api-client';
import { Notice } from './ui/Notice';
import type { AssignmentRole, WorkspacePayload } from '@/lib/types';

export function GovernanceTab({
  workspace,
  onRefresh,
}: {
  workspace: WorkspacePayload;
  onRefresh: () => Promise<void>;
}) {
  const actor = workspace.actor;
  const isAdmin =
    actor.user.systemRole === 'admin' || actor.user.systemRole === 'super_admin';
  const canManageAnyGroup = isAdmin || actor.bodyLeaderBodyIds.length > 0;

  const [assignScope, setAssignScope] = useState<'body' | 'group'>('group');
  const [assignBodyId, setAssignBodyId] = useState(workspace.bodies[0]?.id ?? '');
  const [assignGroupId, setAssignGroupId] = useState(workspace.groups[0]?.id ?? '');
  const [assignUserId, setAssignUserId] = useState(
    workspace.governanceUsers.find((u) => u.isUsable)?.id ?? ''
  );
  const [assignRole, setAssignRole] = useState<AssignmentRole>('care_leader');

  const [newGroupCode, setNewGroupCode] = useState('');
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupBodyId, setNewGroupBodyId] = useState(workspace.bodies[0]?.id ?? '');
  const [newGroupDistrict, setNewGroupDistrict] = useState('เมืองกาฬสินธุ์');

  const [transferGroupId, setTransferGroupId] = useState(workspace.groups[0]?.id ?? '');
  const [transferBodyId, setTransferBodyId] = useState(
    workspace.bodies[1]?.id ?? workspace.bodies[0]?.id ?? ''
  );
  const [transferReason, setTransferReason] = useState('ปรับขอบเขตการดูแลระดับบอดี้');

  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmKey, setConfirmKey] = useState<string | null>(null);

  async function runOrgAction(body: Record<string, unknown>, okText: string) {
    setBusy(true);
    setMsg(null);
    try {
      await apiRequest('/api/v1/organization', { method: 'POST', body });
      setMsg({ type: 'ok', text: okText });
      await onRefresh();
    } catch (err) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'ดำเนินการไม่สำเร็จ',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="องค์กรและสิทธิ์ผู้ดูแล"
        description="ดูว่าแต่ละบอดี้มีใครรับผิดชอบ มอบหมายหน้าที่ และดูแลบัญชีผู้ใช้ การย้ายกลุ่มไม่ลบประวัติรายงานเดิม"
      />

      {msg && (
        <Notice tone={msg.type === 'ok' ? 'success' : 'error'}>{msg.text}</Notice>
      )}

      {/* Bodies Health Ledger */}
      <section className="fm-panel grid divide-y divide-fm-border overflow-hidden xl:grid-cols-2 xl:divide-x xl:divide-y-0">
        {workspace.bodies.map((b) => (
          <div key={b.id} className="bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-semibold text-fm-ink">
                  {b.nameTh}
                </h2>
                <span className="mt-1 inline-block rounded-md border border-fm-edge bg-fm-paper-tint px-2 py-0.5 tabular-nums text-base font-bold text-fm-ink">
                  {b.code}
                </span>
              </div>
              <span
                className={`fm-sticker ${
                  b.hasEligibleBodyLeader
                    ? 'bg-fm-accent-soft text-fm-ink'
                    : 'bg-fm-danger-soft text-fm-danger-ink'
                }`}
              >
                {b.hasEligibleBodyLeader
                  ? 'พร้อมอนุมัติ (มีหัวหน้าบอดี้)'
                  : 'ขาดหัวหน้าบอดี้ (รายงานจะส่งต่อไม่ได้)'}
              </span>
            </div>

            <div className="mt-4 divide-y divide-fm-border rounded-xl border border-fm-border bg-fm-canvas">
              {b.bodyLeaders.map((l) => (
                <div
                  key={l.assignmentId}
                  className="flex items-center justify-between px-4 py-2.5 text-base font-bold text-fm-ink"
                >
                  <span>
                    {l.displayName} ({thaiLabel(l.accountStatus)})
                  </span>
                  {isAdmin && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        const key = `revoke:${l.assignmentId}`;
                        if (confirmKey !== key) {
                          setConfirmKey(key);
                          return;
                        }
                        setConfirmKey(null);
                        void runOrgAction(
                          {
                            action: 'revoke_assignment',
                            assignmentId: l.assignmentId,
                            reason: 'ปรับปรุงการมอบหมายระดับบอดี้',
                          },
                          'ถอดถอนตำแหน่งระดับบอดี้เรียบร้อย'
                        );
                      }}
                      className={`fm-btn min-h-[48px] px-3.5 py-1.5 text-base ${
                        confirmKey === `revoke:${l.assignmentId}`
                          ? 'bg-fm-danger text-fm-paper'
                          : 'bg-fm-danger-soft text-fm-danger-ink'
                      }`}
                    >
                      {confirmKey === `revoke:${l.assignmentId}` ? 'กดซ้ำเพื่อยืนยันถอดถอน' : 'ถอดถอน'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Assign Leadership Role (DEC-09 Enforced) */}
      {canManageAnyGroup && (
        <section className="fm-panel overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-fm-border px-6 py-4">
            <h2 className="font-display text-2xl font-semibold text-fm-ink">
              มอบหมายหน้าที่ผู้นำ
            </h2>
            <UserCog className="h-6 w-6 text-fm-ink" aria-hidden="true" />
          </div>

          <div className="space-y-4 p-6">
            <p className="text-base font-medium text-fm-ink-secondary">
              หัวหน้าบอดี้มอบหมายบทบาทได้เฉพาะกลุ่มในบอดี้ของตนเองเท่านั้น
              และระบบรับเฉพาะบัญชีที่เปิดใช้งานพร้อมล็อกอินแล้ว
            </p>

            <div className="grid max-w-2xl gap-4">
              <label className="block min-w-0">
                <span className="mb-1.5 block text-lg font-semibold text-fm-ink">ระดับการมอบหมาย</span>
                <select
                  value={assignScope}
                  onChange={(e) => {
                    const v = e.target.value as 'body' | 'group';
                    setAssignScope(v);
                    setAssignRole(v === 'body' ? 'body_leader' : 'care_leader');
                  }}
                  className="fm-input w-full font-bold"
                >
                  <option value="group">ระดับกลุ่มพันธกิจบ้าน</option>
                  {isAdmin && <option value="body">ระดับบอดี้</option>}
                </select>
              </label>

              {assignScope === 'body' ? (
                <label className="block min-w-0">
                  <span className="mb-1.5 block text-lg font-semibold text-fm-ink">เลือกบอดี้</span>
                  <select
                    value={assignBodyId}
                    onChange={(e) => setAssignBodyId(e.target.value)}
                    className="fm-input w-full font-bold"
                  >
                    {workspace.bodies.map((b) => (
                      <option key={b.id} value={b.id}>
                        {shortName(b.nameTh)}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="block min-w-0">
                  <span className="mb-1.5 block text-lg font-semibold text-fm-ink">เลือกกลุ่มพันธกิจ</span>
                  <select
                    value={assignGroupId}
                    onChange={(e) => setAssignGroupId(e.target.value)}
                    className="fm-input w-full font-bold"
                  >
                    {workspace.groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {shortName(g.nameTh)}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="block min-w-0">
                <span className="mb-1.5 block text-lg font-semibold text-fm-ink">เลือกบทบาท</span>
                <select
                  value={assignRole}
                  onChange={(e) => setAssignRole(e.target.value as AssignmentRole)}
                  className="fm-input w-full font-bold"
                >
                  {assignScope === 'body' ? (
                    <option value="body_leader">หัวหน้าบอดี้</option>
                  ) : (
                    <>
                      <option value="care_leader">หัวหน้าแคร์</option>
                      <option value="coordinator">ผู้ประสานงาน</option>
                      <option value="group_leader">ผู้นำกลุ่ม</option>
                    </>
                  )}
                </select>
              </label>

              <label className="block min-w-0">
                <span className="mb-1.5 block text-lg font-semibold text-fm-ink">เลือกผู้ใช้งาน</span>
                <select
                  value={assignUserId}
                  onChange={(e) => setAssignUserId(e.target.value)}
                  className="fm-input w-full font-bold"
                >
                  {workspace.governanceUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.displayName}{u.isUsable ? '' : ` [${thaiLabel(u.status)}]`}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <button
              type="button"
              disabled={busy || !assignUserId}
              onClick={() =>
                runOrgAction(
                  {
                    action: 'assign_role',
                    userId: assignUserId,
                    scopeType: assignScope,
                    bodyId: assignScope === 'body' ? assignBodyId : null,
                    groupId: assignScope === 'group' ? assignGroupId : null,
                    roleType: assignRole,
                    isPrimary: true,
                  },
                  'บันทึกการมอบหมายหน้าที่เรียบร้อยแล้ว'
                )
              }
              className="fm-btn fm-btn-secondary text-base"
            >
              <span>บันทึกการมอบหมาย</span>
            </button>
          </div>
        </section>
      )}

      {/* Create New Group & Transfer Group Body */}
      {canManageAnyGroup && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="fm-panel overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-fm-border px-6 py-4">
              <h2 className="font-display text-xl font-semibold text-fm-ink">
                ตั้งกลุ่มพันธกิจบ้านใหม่
              </h2>
              <UserPlus className="h-5 w-5 text-fm-ink" aria-hidden="true" />
            </div>

            <div className="space-y-4 p-6">
              <div className="grid gap-4">
                <label className="block min-w-0">
                  <span className="mb-1.5 block text-lg font-semibold text-fm-ink">รหัสกลุ่ม</span>
                  <input
                    type="text"
                    value={newGroupCode}
                    onChange={(e) => setNewGroupCode(e.target.value)}
                    placeholder="รหัสกลุ่ม เช่น GRP-KHAMPHAENG"
                    className="fm-input w-full"
                  />
                </label>
                <label className="block min-w-0">
                  <span className="mb-1.5 block text-lg font-semibold text-fm-ink">ชื่อกลุ่มพันธกิจบ้าน</span>
                  <input
                    type="text"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="ชื่อกลุ่มพันธกิจบ้าน"
                    className="fm-input w-full"
                  />
                </label>
                <label className="block min-w-0">
                  <span className="mb-1.5 block text-lg font-semibold text-fm-ink">บอดี้ของกลุ่มใหม่</span>
                  <select
                    value={newGroupBodyId}
                    onChange={(e) => setNewGroupBodyId(e.target.value)}
                    className="fm-input w-full font-bold"
                  >
                    {workspace.bodies.map((b) => (
                      <option key={b.id} value={b.id}>
                        {shortName(b.nameTh)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block min-w-0">
                  <span className="mb-1.5 block text-lg font-semibold text-fm-ink">อำเภอของกลุ่มใหม่</span>
                  <input
                    type="text"
                    value={newGroupDistrict}
                    onChange={(e) => setNewGroupDistrict(e.target.value)}
                    placeholder="อำเภอ"
                    className="fm-input w-full"
                  />
                </label>
              </div>
              <button
                type="button"
                disabled={busy || !newGroupCode || !newGroupName}
                onClick={() =>
                  runOrgAction(
                    {
                      action: 'create_group',
                      groupCode: newGroupCode,
                      bodyId: newGroupBodyId,
                      nameTh: newGroupName,
                      district: newGroupDistrict,
                      addressSummary: `เขต${newGroupDistrict} จ.กาฬสินธุ์`,
                      latitude: 16.435,
                      longitude: 103.505,
                    },
                    'สร้างกลุ่มพันธกิจบ้านใหม่เรียบร้อย'
                  )
                }
                className="fm-btn fm-btn-primary text-base"
              >
                <span>+ เพิ่มกลุ่มพันธกิจบ้าน</span>
              </button>
            </div>
          </section>

          {isAdmin && (
            <section className="fm-panel overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-fm-border px-6 py-4">
                <h2 className="font-display text-xl font-semibold text-fm-ink">
                  ย้ายกลุ่มข้ามบอดี้ (คงประวัติรายงานเดิมไว้ครบ)
                </h2>
                <ArrowRightLeft className="h-5 w-5 text-fm-ink" aria-hidden="true" />
              </div>

              <div className="space-y-4 p-6">
                <div className="grid gap-4">
                  <label className="block min-w-0">
                    <span className="mb-1.5 block text-lg font-semibold text-fm-ink">กลุ่มที่ต้องการย้าย</span>
                    <select
                      value={transferGroupId}
                      onChange={(e) => setTransferGroupId(e.target.value)}
                      className="fm-input w-full font-bold"
                    >
                      {workspace.groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {shortName(g.nameTh)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block min-w-0">
                    <span className="mb-1.5 block text-lg font-semibold text-fm-ink">บอดี้ปลายทาง</span>
                    <select
                      value={transferBodyId}
                      onChange={(e) => setTransferBodyId(e.target.value)}
                      className="fm-input w-full font-bold"
                    >
                      {workspace.bodies.map((b) => (
                        <option key={b.id} value={b.id}>
                          {shortName(b.nameTh)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block min-w-0">
                    <span className="mb-1.5 block text-lg font-semibold text-fm-ink">เหตุผลในการย้ายกลุ่ม</span>
                    <input
                      type="text"
                      value={transferReason}
                      onChange={(e) => setTransferReason(e.target.value)}
                      placeholder="เหตุผลในการย้ายบอดี้"
                      className="fm-input w-full"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runOrgAction(
                      {
                        action: 'transfer_group',
                        groupId: transferGroupId,
                        toBodyId: transferBodyId,
                        reason: transferReason,
                      },
                      'ย้ายกลุ่มไปยังบอดี้ใหม่เรียบร้อย (ข้อมูลรอบเดิมคงอยู่)'
                    )
                  }
                  className="fm-btn fm-btn-secondary text-base"
                >
                  <span>ยืนยันย้ายสังกัดบอดี้</span>
                </button>
              </div>
            </section>
          )}
        </div>
      )}

      {/* Users Lifecycle + Security Audit Logs (Admin only) */}
      {isAdmin && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="fm-panel overflow-hidden">
            <div className="border-b border-fm-border px-6 py-4">
              <h2 className="font-display text-xl font-semibold text-fm-ink">
                จัดการสถานะบัญชีผู้ใช้
              </h2>
            </div>

            <div className="max-h-[380px] divide-y divide-fm-border overflow-y-auto">
              {workspace.governanceUsers.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-3 bg-white px-6 py-3.5"
                >
                  <div>
                    <div className="text-base font-semibold text-fm-ink">
                      {u.displayName}
                    </div>
                    <div className="tabular-nums text-base font-bold text-fm-ink-secondary">
                      @{u.username} · {thaiLabel(u.systemRole)} · {thaiLabel(u.status)}
                    </div>
                  </div>
                  {u.id !== actor.user.id && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        const key = `user:${u.id}`;
                        if (confirmKey !== key) {
                          setConfirmKey(key);
                          return;
                        }
                        setConfirmKey(null);
                        void runOrgAction(
                          {
                            action: 'update_user_status',
                            targetUserId: u.id,
                            nextStatus: u.status === 'active' ? 'suspended' : 'active',
                            reason: 'ปรับสถานะโดยผู้ดูแลระบบ',
                          },
                          `อัปเดตสถานะบัญชี ${u.username} แล้ว`
                        );
                      }}
                      className={`fm-btn min-h-[48px] px-3.5 py-1.5 text-base ${
                        confirmKey === `user:${u.id}`
                          ? 'bg-fm-danger text-fm-paper'
                          : u.status === 'active'
                            ? 'bg-fm-danger-soft text-fm-danger-ink'
                            : 'fm-btn-primary'
                      }`}
                    >
                      {confirmKey === `user:${u.id}`
                        ? 'กดซ้ำเพื่อยืนยัน'
                        : u.status === 'active'
                          ? 'ระงับบัญชี'
                          : 'เปิดใช้งาน'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="fm-panel overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-fm-border px-6 py-4">
              <h2 className="font-display text-xl font-semibold text-fm-ink">
                ประวัติเหตุการณ์ความปลอดภัย (ลบหรือแก้ไม่ได้)
              </h2>
              <ShieldCheck className="h-5 w-5 text-fm-ink" aria-hidden="true" />
            </div>

            <div className="max-h-[380px] divide-y divide-fm-border overflow-y-auto tabular-nums text-base">
              {workspace.securityLogs.map((log) => (
                <div key={log.id} className="bg-white px-6 py-3 text-fm-ink">
                  <div className="font-bold">
                    <span className="rounded bg-fm-accent-soft px-1.5 py-0.5 text-fm-ink">
                      {thaiLabel(log.outcome)}
                    </span>{' '}
                    {thaiLabel(log.action)} · {thaiLabel(log.targetType)}
                  </div>
                  <div className="mt-1 font-medium text-fm-ink-secondary">
                    {new Date(log.createdAt).toLocaleString('th-TH')}{' '}
                    {log.reason ? `| ${log.reason}` : ''}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
