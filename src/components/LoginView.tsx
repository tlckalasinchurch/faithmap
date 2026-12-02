'use client';

import { Notice } from './ui/Notice';
import { useState } from 'react';
import {
  ArrowUpRight,
  KeyRound,
  Lock,
  MessageCircle,
  Sparkles,
  UserCheck,
  Zap,
} from '@/components/icons';
import { apiRequest } from '@/lib/api-client';
import type { DemoAccountOption } from '@/lib/types';

export function LoginView({
  demoEnabled,
  demoAccounts,
  onAuthenticated,
}: {
  demoEnabled: boolean;
  demoAccounts: DemoAccountOption[];
  onAuthenticated: () => Promise<void>;
}) {
  const [username, setUsername] = useState('wichai_nonthan');
  const [password, setPassword] = useState('FaithMap2026!');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      await apiRequest('/api/v1/auth', {
        method: 'POST',
        body: { action: 'login_password', username, password },
      });
      await onAuthenticated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'เข้าสู่ระบบไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoSwitch(userId: string) {
    setLoading(true);
    setErrorMsg(null);
    try {
      await apiRequest('/api/v1/auth', {
        method: 'POST',
        body: { action: 'demo_switch', userId },
      });
      await onAuthenticated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'สลับบัญชีไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  }

  async function handleLineDemoConnect() {
    // Real LINE sign-in is added with the LINE MINI App (needs owner-created LINE channel).
    // The old demo call sent a fixed LINE ID to the server. That call is removed for security.
    setErrorMsg(
      'การเข้าสู่ระบบด้วย LINE ยังไม่เปิดใช้งาน กรุณาเข้าสู่ระบบด้วยชื่อผู้ใช้และรหัสผ่านไปก่อน'
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden px-4 py-6 text-fm-ink sm:py-8">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Bento Hero Banner */}
        <section className="fm-panel-ink relative overflow-hidden p-5 sm:p-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-fm-canvas sm:text-5xl">
                FaithMap · พันธกิจบ้านกาฬสินธุ์
              </h1>
              <p className="mt-3 text-lg font-medium text-fm-paper-tint">
                ระบบส่งรายงานกลุ่มบ้านประจำสัปดาห์ ครบจบใน 3 ขั้นตอน ติดตามดูแลสมาชิก
                และสรุปประชุมผู้นำวันอาทิตย์ 20:30 น.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="fm-sticker bg-fm-lime text-fm-ink">
                <Zap className="h-4 w-4" aria-hidden="true" />
                <span>ส่งรายงานง่าย 3 ขั้นตอน</span>
              </span>
              <span className="fm-sticker bg-fm-amber text-fm-ink">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>18 อำเภอกาฬสินธุ์</span>
              </span>
            </div>
          </div>
        </section>

        {errorMsg && (
          <Notice tone="error">{errorMsg}</Notice>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Login Studio Deck */}
          <section className="fm-panel p-6 sm:p-7 lg:col-span-5">
            <div className="mb-5 flex items-center justify-between gap-3 border-b-2 border-fm-ink pb-4">
              <h2 className="font-display text-2xl font-extrabold text-fm-ink">
                เข้าสู่ระบบผู้นำพันธกิจ
              </h2>
              <Lock className="h-6 w-6 text-fm-violet" aria-hidden="true" />
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleLineDemoConnect}
              className="fm-btn mb-5 min-h-[54px] w-full bg-fm-line text-base text-fm-paper hover:bg-fm-line-hover"
            >
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
              <span>เข้าสู่ระบบด้วย LINE</span>
            </button>

            <form
              onSubmit={handlePasswordLogin}
              className="space-y-4 border-t-2 border-dashed border-fm-ink/30 pt-5"
            >
              <div>
                <label
                  htmlFor="fm-login-user"
                  className="mb-1.5 block text-base font-bold text-fm-ink"
                >
                  ชื่อผู้ใช้ (Username)
                </label>
                <input
                  id="fm-login-user"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="fm-input w-full"
                  placeholder="เช่น wichai_nonthan"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="fm-login-pass"
                  className="mb-1.5 block text-base font-bold text-fm-ink"
                >
                  รหัสผ่าน (Password)
                </label>
                <input
                  id="fm-login-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="fm-input w-full"
                  required
                />
                <p className="mt-2 text-sm font-medium text-fm-ink-secondary">
                  รหัสผ่านเริ่มต้นสำหรับบัญชีนำร่อง:{' '}
                  <code className="rounded-md border border-fm-ink bg-fm-paper-tint px-2 py-0.5 font-mono font-bold text-fm-ink">
                    FaithMap2026!
                  </code>
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="fm-btn fm-btn-lime min-h-[54px] w-full text-base"
              >
                <KeyRound className="h-5 w-5" aria-hidden="true" />
                <span>{loading ? 'กำลังตรวจสอบ…' : 'เข้าสู่ระบบ'}</span>
              </button>
            </form>
          </section>

          {/* Role Switcher Bento Deck */}
          {demoEnabled && (
            <section className="fm-panel overflow-hidden lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-fm-ink bg-fm-paper-tint px-6 py-4">
                <h2 className="font-display text-2xl font-extrabold text-fm-ink">
                  เลือกชื่อผู้นำเพื่อเข้าใช้งานทันที
                </h2>
                <UserCheck className="h-6 w-6 text-fm-violet" aria-hidden="true" />
              </div>

              <p className="border-b-2 border-fm-ink bg-fm-canvas px-6 py-3 text-base font-medium text-fm-ink-secondary">
                แตะที่ชื่อผู้นำเพื่อทดสอบการส่งรายงาน ตรวจทาน อนุมัติ และดูข้อมูลในมุมมองของแต่ละตำแหน่ง
              </p>

              <div className="divide-y-2 divide-fm-ink">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoSwitch(acc.id)}
                    className="flex min-h-[60px] w-full items-center justify-between gap-3 bg-white px-6 py-3.5 text-left transition hover:bg-fm-lime/40 disabled:opacity-60"
                  >
                    <div>
                      <div className="text-base font-extrabold text-fm-ink">
                        {acc.displayName}
                      </div>
                      <div className="font-mono text-sm font-medium text-fm-ink-secondary">
                        @{acc.username}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="fm-sticker bg-fm-violet-soft text-fm-ink">
                        {acc.systemRole}
                      </span>
                      <ArrowUpRight className="h-5 w-5 text-fm-ink" aria-hidden="true" />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
