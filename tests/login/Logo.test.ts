import { createElement } from 'react';
import { describe, expect, it } from 'vitest';

/**
 * PARKED test stub: Task 1, step 1 of docs/superpowers/plans/2025-11-17-login-page.md.
 * The plan (a separate /login page) has not started: `Logo` does not exist and the DOM
 * environment it needs (jsdom) is not a dependency. Product decision 2026-12-02: park it,
 * do not build Logo or install jsdom in the UI refactor round.
 *
 * To resume: create src/app/login/components/Logo.tsx, add jsdom, give this file vitest's
 * per-file environment pragma set to jsdom, and remove `.skip`. Once Logo exists, the
 * @ts-expect-error below fails type-check, which is the reminder to un-skip.
 * Note: the plan's `font-kanit` class does not exist here; the display face is `font-display`.
 */
describe.skip('Logo (parked: login page plan not started)', () => {
  it('renders FaithMap logo with correct typography', async () => {
    const { render, screen } = await import('@testing-library/react');
    // @ts-expect-error Logo is created by Task 1 of the login plan and does not exist yet.
    const { default: Logo } = await import('@/app/login/components/Logo');
    render(createElement(Logo));
    expect(screen.getByText('FaithMap')).toBeInTheDocument();
    expect(screen.getByText('FaithMap')).toHaveClass('font-kanit');
  });
});
