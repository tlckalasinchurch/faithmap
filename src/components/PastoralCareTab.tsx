'use client';

import { thaiLabel } from '@/lib/thai-labels';
import { PageHeader } from './ui/PageHeader';
import { useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Lock,
  UserCheck,
  UserPlus,
  Users,
} from '@/components/icons';
import { apiRequest } from '@/lib/api-client';
import { Notice } from './ui/Notice';
import { normalizeThaiPhone } from '@/lib/phone';
import type { WorkspacePayload } from '@/lib/types';

export function PastoralCareTab({
  workspace,
  onRefresh,
}: {
  workspace: WorkspacePayload;
  onRefresh: () => Promise<void>;
}) {
  const [groupId, setGroupId] = useState(workspace.groups[0]?.id ?? '');
  const [fullName, setFullName] = useState('');
  const [nickname, setNickname] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string; at: string } | null>(null);
  const notice = (at: string) =>
    msg?.at === at && (
      <div className="px-4 py-3 sm:px-6">
        <Notice tone={msg.type === 'ok' ? 'success' : 'error'}>{msg.text}</Notice>
      </div>
    );

  const isPastor = workspace.actor.user.systemRole === 'mission_leader';
  const isPiiMaskedView =
    workspace.members.some((m) => m.piiMasked) ||
    workspace.visitors.some((v) => v.piiMasked) ||
    isPastor;

  async function handleRegisterVisitor(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await apiRequest('/api/v1/pastoral', {
        method: 'POST',
        body: {
          action: 'register_visitor',
          groupId,
          fullName,
          nickname: nickname || null,
          phoneE164: normalizeThaiPhone(phone),
          consentForContact: consent,
          visitType: 'new_visitor',
          createFollowUp: true,
        },
      });
      setFullName('');
      setNickname('');
      setPhone('');
      setConsent(false);
      setMsg({ type: 'ok', text: 'ลงทะเบียนผู้เยี่ยมใหม่และสร้างงานติดตามเรียบร้อยแล้ว', at: 'register' });
      await onRefresh();
    } catch (err) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'ไม่สามารถบันทึกผู้เยี่ยมได้',
        at: 'register',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleConvertVisitor(visitorId: string, originGroupId: string | null) {
    setBusy(true);
    setMsg(null);
    try {
      await apiRequest('/api/v1/pastoral', {
        method: 'POST',
        body: {
          action: 'convert_visitor',
          visitorId,
          targetGroupId: originGroupId || groupId,
        },
      });
      setMsg({ type: 'ok', text: 'โอนย้ายผู้เยี่ยมเป็นสมาชิกประจำกลุ่มเรียบร้อยแล้ว', at: visitorId });
      await onRefresh();
    } catch (err) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'ไม่สามารถโอนย้ายสมาชิกได้',
        at: visitorId,
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleFollowUpStatus(
    followUpId: string,
    status: 'open' | 'in_progress' | 'completed'
  ) {
    setBusy(true);
    setMsg(null);
    try {
      await apiRequest('/api/v1/pastoral', {
        method: 'POST',
        body: {
          action: 'update_follow_up',
          followUpId,
          status,
        },
      });
      setMsg({ type: 'ok', text: 'บันทึกสถานะการติดตามแล้ว', at: followUpId });
      await onRefresh();
    } catch (err) {
      setMsg({
        type: 'err',
        at: followUpId,
        text: err instanceof Error ? err.message : 'อัปเดตสถานะไม่สำเร็จ',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="สมาชิกและผู้เยี่ยม"
        description="ลงทะเบียนผู้เยี่ยมใหม่ และดูว่าใครยังรอการติดตาม"
      />

      {isPiiMaskedView && (
        <section className="fm-panel flex items-start gap-3.5 bg-fm-info-soft p-5 text-fm-ink">
          <Lock className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
          <div>
            <h2 className="font-display text-xl font-semibold text-fm-ink">
              ซ่อนข้อมูลส่วนตัวตามสิทธิ์
            </h2>
            <p className="mt-1 text-base font-medium text-fm-ink">
              ในมุมมองภาพรวม (เช่น ศิษยาภิบาล) ระบบจะซ่อนชื่อ ชื่อเล่น และเบอร์โทรรายบุคคลเพื่อความเป็นส่วนตัว
            </p>
          </div>
        </section>
      )}

      {/* Visitor Registration Bento Form (DEC-10 PDPA) */}
      <form onSubmit={handleRegisterVisitor} className="fm-panel overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-fm-border px-4 py-4 sm:px-6">
          <h2 className="font-display text-2xl font-semibold text-fm-ink">
            บันทึกผู้เยี่ยมใหม่
          </h2>
          <UserPlus className="h-6 w-6 text-fm-ink" aria-hidden="true" />
        </div>

        <div className="space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            <label className="block min-w-0 sm:col-span-2 2xl:col-span-1">
              <span className="mb-1.5 block text-lg font-semibold text-fm-ink">กลุ่มพันธกิจ</span>
              <select
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
                className="fm-input w-full font-bold"
              >
                {workspace.groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nameTh}
                  </option>
                ))}
              </select>
            </label>
            <label className="block min-w-0">
              <span className="mb-1.5 block text-lg font-semibold text-fm-ink">ชื่อ-นามสกุลผู้เยี่ยม *</span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="fm-input w-full"
              />
            </label>
            <label className="block min-w-0">
              <span className="mb-1.5 block text-lg font-semibold text-fm-ink">ชื่อเล่น</span>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="fm-input w-full"
              />
            </label>
            <label className="block min-w-0">
              <span className="mb-1.5 block text-lg font-semibold text-fm-ink">เบอร์โทรศัพท์</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="เช่น 081-234-5678"
                className="fm-input w-full"
              />
            </label>
          </div>

          <div className="flex flex-col justify-between gap-3 border-t border-fm-border pt-4 sm:flex-row sm:items-center">
            <label className="flex min-h-[48px] cursor-pointer items-center gap-3 text-base font-bold text-fm-ink">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="h-5 w-5 accent-fm-accent"
              />
              <span>ผู้เยี่ยมยินยอมให้เก็บเบอร์โทรเพื่อติดต่อเยี่ยมเยียน</span>
            </label>
            <button
              type="submit"
              disabled={busy || !groupId}
              className="fm-btn fm-btn-secondary text-base"
            >
              <span>บันทึกผู้เยี่ยมใหม่</span>
            </button>
          </div>
        </div>
        {notice('register')}
      </form>

      {/* Follow-Up Queue Ledger */}
      <section className="fm-panel overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-fm-border px-4 py-4 sm:px-6">
          <h2 className="font-display text-2xl font-semibold text-fm-ink">
            คิวงานเยี่ยมติดตามอภิบาล ({workspace.followUps.length} รายการ)
          </h2>
          <ClipboardList className="h-6 w-6 text-fm-info" aria-hidden="true" />
        </div>

        <div className="divide-y divide-fm-border">
          {workspace.followUps.map((f) => (
            <div key={f.id}>
            <div
              className="flex flex-col justify-between gap-3 bg-white px-6 py-4 sm:flex-row sm:items-center"
            >
              <div>
                <div className="text-base font-semibold text-fm-ink">{f.title}</div>
                <div className="text-base font-medium text-fm-ink-secondary">
                  {f.groupName} {f.notes ? `· ${f.notes}` : ''}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {f.status !== 'completed' ? (
                  <>
                    {f.status === 'open' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleFollowUpStatus(f.id, 'in_progress')}
                        className="fm-btn bg-fm-info-soft px-3.5 py-1.5 text-base text-fm-ink"
                      >
                        <span>กำลังติดตาม</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleFollowUpStatus(f.id, 'completed')}
                      className="fm-btn fm-btn-primary px-4 py-1.5 text-base"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>เยี่ยมสำเร็จ</span>
                    </button>
                  </>
                ) : (
                  <span className="fm-sticker bg-fm-accent-soft text-fm-ink">
                    ดำเนินการเสร็จสิ้น
                  </span>
                )}
              </div>
            </div>
            {notice(f.id)}
            </div>
          ))}
        </div>
      </section>

      {/* Visitors & Members Split Ledgers */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="fm-panel overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-fm-border px-4 py-4 sm:px-6">
            <h2 className="font-display text-2xl font-semibold text-fm-ink">
              ทำเนียบผู้เยี่ยม ({workspace.visitors.length})
            </h2>
            <UserCheck className="h-6 w-6 text-fm-ink" aria-hidden="true" />
          </div>

          <div className="divide-y divide-fm-border">
            {workspace.visitors.map((v) => (
              <div key={v.id}>
              <div
                className="flex flex-col justify-between gap-3 bg-white px-6 py-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="text-base font-semibold text-fm-ink">{v.fullName}</div>
                  <div className="text-base font-medium text-fm-ink-secondary">
                    {v.originGroupName} · โทร: {v.phone ?? 'ไม่ระบุ'} · การติดต่อกลับ:{' '}
                    {v.consentForContact ? 'ยินยอมแล้ว' : 'ยังไม่ให้เบอร์'}
                  </div>
                </div>
                {v.convertedMemberId ? (
                  <span className="fm-sticker bg-fm-accent-soft text-fm-ink">
                    โอนเป็นสมาชิกแล้ว
                  </span>
                ) : (
                  !isPastor && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleConvertVisitor(v.id, v.firstOriginGroupId)}
                      className="fm-btn fm-btn-secondary px-3.5 py-1.5 text-base"
                    >
                      <span>รับเป็นสมาชิกกลุ่ม</span>
                    </button>
                  )
                )}
              </div>
              {notice(v.id)}
              </div>
            ))}
          </div>
        </section>

        <section className="fm-panel overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-fm-border px-4 py-4 sm:px-6">
            <h2 className="font-display text-2xl font-semibold text-fm-ink">
              สมาชิกกลุ่มพันธกิจบ้าน ({workspace.members.length})
            </h2>
            <Users className="h-6 w-6 text-fm-ink" aria-hidden="true" />
          </div>

          <div className="max-h-[460px] divide-y divide-fm-border overflow-y-auto">
            {workspace.members.map((m) => (
              <div
                key={m.membershipId}
                className="flex items-center justify-between gap-3 bg-white px-6 py-3.5"
              >
                <div>
                  <div className="text-base font-semibold text-fm-ink">{m.fullName}</div>
                  <div className="text-base font-medium text-fm-ink-secondary">
                    {m.groupName} · โทร: {m.phone ?? '-'}
                  </div>
                </div>
                <span className="fm-sticker bg-fm-paper-tint text-fm-ink">
                  {thaiLabel(m.membershipRole)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
