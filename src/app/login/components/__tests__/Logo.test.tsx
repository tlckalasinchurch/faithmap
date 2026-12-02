import { describe, expect, it } from 'vitest';

/**
 * PARKED test stub: Task 1, step 1 of docs/superpowers/plans/2025-11-17-login-page.md
 * (same parking note as tests/login/Logo.test.ts; decision 2026-12-02).
 * vitest only collects tests/**, so this file is type-checked but not run. When the login
 * plan resumes, move it under tests/, create ../Logo.tsx, add jsdom and remove `.skip`.
 */
describe.skip('Logo (parked: login page plan not started)', () => {
  it('renders FaithMap logo with correct typography', async () => {
    const { render, screen } = await import('@testing-library/react');
    // @ts-expect-error Logo is created by Task 1 of the login plan and does not exist yet.
    const { default: Logo } = await import('../Logo');
    render(<Logo />);
    expect(screen.getByText('FaithMap')).toBeInTheDocument();
    expect(screen.getByText('FaithMap')).toHaveClass('font-kanit');
  });
});
