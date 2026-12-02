'use client';

import { Notice } from './ui/Notice';
import { useState } from 'react';
import { ChevronRight, KeyRound, MessageCircle } from '@/components/icons';
import { apiRequest } from '@/lib/api-client';
import type { DemoAccountOption, SystemRole } from '@/lib/types';

const ROLE_LABEL_TH: Record<SystemRole, string> = {
  super_admin: 'ผู้ดูแลระบบสูงสุด',
  admin: 'ผู้ดูแลระบบ',
  mission_leader: 'ผู้นำพันธกิจ',
  standard_user: 'ผู้ใช้ทั่วไป',
};

export function LoginView({
  demoEnabled,
  demoAccounts,
  onAuthenticated,
}: {
  demoEnabled: boolean;
  demoAccounts: DemoAccountOption[];
  onAuthenticated: () => Promise<void>;
}) {
  // Test accounts are pre-filled only in demo mode. A real deployment never shows a username or password.
  const [username, setUsername] = useState(demoEnabled ? 'wichai_nonthan' : '');
  const [password, setPassword] = useState(demoEnabled ? 'FaithMap2026!' : '');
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
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-8 text-fm-ink">
      <header className="mb-8">
        <h1 className="font-display text-3xl font-semibold text-fm-ink">FaithMap</h1>
        <p className="mt-2 text-lg text-fm-ink-secondary">
          ส่งรายงานกลุ่มบ้านประจำสัปดาห์ได้ง่ายๆ ใน 3 ขั้นตอน
        </p>
      </header>

      {errorMsg && (
        <div className="mb-5">
          <Notice tone="error">{errorMsg}</Notice>
        </div>
      )}

      <form onSubmit={handlePasswordLogin} className="space-y-5">
        <div>
          <label htmlFor="fm-login-user" className="mb-2 block text-lg font-semibold">
            ชื่อผู้ใช้
          </label>
          <input
            id="fm-login-user"
            type="text"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="fm-input w-full"
            required
          />
        </div>

        <div>
          <label htmlFor="fm-login-pass" className="mb-2 block text-lg font-semibold">
            รหัสผ่าน
          </label>
          <input
            id="fm-login-pass"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="fm-input w-full"
            required
          />
        </div>

        <button type="submit" disabled={loading} className="fm-btn fm-btn-primary w-full text-lg">
          <KeyRound className="h-5 w-5" aria-hidden="true" />
          <span>{loading ? 'กำลังตรวจสอบ…' : 'เข้าสู่ระบบ'}</span>
        </button>
      </form>

      <div className="mt-6">
        <button
          type="button"
          disabled={loading}
          onClick={handleLineDemoConnect}
          className="fm-btn fm-btn-secondary w-full text-lg"
        >
          <MessageCircle className="h-5 w-5 text-fm-line" aria-hidden="true" />
          <span>เข้าสู่ระบบด้วย LINE</span>
        </button>
        <p className="mt-2 text-base text-fm-ink-muted">ยังไม่เปิดให้ใช้งานในตอนนี้</p>
      </div>

      {demoEnabled && (
        <section className="mt-10" aria-labelledby="fm-demo-title">
          <h2 id="fm-demo-title" className="text-xl font-semibold">
            บัญชีสำหรับทดลองใช้
          </h2>
          <p className="mt-1 text-base text-fm-ink-muted">
            เลือกชื่อเพื่อดูระบบในมุมมองของแต่ละตำแหน่ง ใช้ในโหมดทดลองเท่านั้น
          </p>
          <ul className="mt-3 divide-y divide-fm-border overflow-hidden rounded-xl border border-fm-border bg-fm-paper">
            {demoAccounts.map((acc) => (
              <li key={acc.id}>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoSwitch(acc.id)}
                  className="flex min-h-[64px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-fm-paper-tint disabled:opacity-60"
                >
                  <span>
                    <span className="block text-lg font-semibold">{acc.displayName}</span>
                    <span className="block text-base text-fm-ink-muted">
                      {ROLE_LABEL_TH[acc.systemRole] ?? acc.systemRole}
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-fm-ink-muted" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
