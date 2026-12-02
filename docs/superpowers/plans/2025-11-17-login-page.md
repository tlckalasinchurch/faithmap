# แผนการพัฒนาหน้าจอ Login (Login Page Implementation Plan)

> **สำหรับ AI workers:** ต้องใช้ sub-skill: superpowers:subagent-driven-development (แนะนำ) หรือ superpowers:executing-plans เพื่อทำตามแผนงานทีละ task ใช้ checkbox (`- [ ]`) เพื่อติดตามความคืบหน้า

**เป้าหมาย:** สร้างหน้าจอ Login แบบ mobile-first สำหรับ FaithMap โดยใช้ LINE Login เป็น action หลัก สอดคล้องกับ Neo-Brutalist Tactile design system

**สถาปัตยกรรม:** หน้าเดียว Next.js App Router component ใช้ Tailwind CSS กับ custom design tokens จาก DESIGN.md หน้าจอแสดง UI พร้อม LINE Login integration (placeholder สำหรับ LIFF SDK) และ fallback links ไปยัง email/password และ registration routes

**Tech Stack:** Next.js 15 (App Router), TypeScript, Tailwind CSS, LIFF SDK (placeholder integration)

**Spec:** อิงตาม design proposal ใน session (2025-11-17) และ DESIGN.md tokens

## ข้อจำกัดทั่วไป (Global Constraints)

- ปุ่มสัมผัสขั้นต่ำ 48px สำหรับทุก interactive control (min-h-[48px])
- ขนาดตัวอักษรขั้นต่ำ 16px พร้อม line-height 1.65 สำหรับความอ่านง่ายภาษาไทย
- อัตราสีสอดคล้อง WCAG AA (Lime bg #c8ff00 + Ink text #141413 = 14.6:1)
- Neo-Brutalist design tokens: เส้นขอบ 2px solid #141413, เงา 4px 4px 0px #141413
- Font stack: Kanit (display), Noto Sans Thai (body), JetBrains Mono (mono)
- Color tokens: Electric Acid Lime (#c8ff00), Carbon Ink (#141413), Cool Studio Ice (#f0f4f8)
- ใชคำศัพท์์ไทยง่ายๆ หลีกเลี่ยง technical jargon

## จุดที่ต้องตรวจสอบ (Review Focus)

- Mobile viewport (390px width): ปุ่ม LINE Login เต็มความกว้าง container โดยไม่ overflow
- LINE Login failure state: แสดงข้อความ error เป็นภาษาไทย พร้อม retry option ที่ชัดเจน
- Fallback link navigation: navigate ถูกไป /login/email และ /register
- Focus states: วงกลม 3px solid #1d4ed8 พร้อม offset 2px บนทุก interactive element
- Reduced motion preference: ปิด hover lift animations แต่ยังรักษา functionality

---

## โครงสร้างไฟล์ (File Structure)

```
src/
  app/
    login/
      page.tsx           # Login page component
      components/
        LoginForm.tsx    # Login form with LINE button
        Logo.tsx         # FaithMap logo component
  components/
    ui/
      Button.tsx         # Existing button component (verify fm-btn-lime token exists)
```

---

### Task 1: สร้าง Logo component

**ไฟล์:**
- สร้าง: `src/app/login/components/Logo.tsx`

**Interfaces:**
- ใช้: ไม่มี
- สร้าง: `<Logo />` component พร้อม Kanit typography

- [ ] **Step 1: เขียน test ที่ยังไม่ผ่าน**

```typescript
// src/app/login/components/__tests__/Logo.test.tsx
import { render, screen } from '@testing-library/react'
import Logo from '../Logo'

describe('Logo', () => {
  it('renders FaithMap logo with correct typography', () => {
    render(<Logo />)
    expect(screen.getByText('FaithMap')).toBeInTheDocument()
    expect(screen.getByText('FaithMap')).toHaveClass('font-kanit')
  })
})
```

- [ ] **Step 2: รัน test เพื่อยืนยันว่ายังไม่ผ่าน**

รัน: `npm test -- Logo.test.tsx`
คาดหว่า: FAIL พร้อมข้อความ "Cannot find module '../Logo'"

- [ ] **Step 3: Implement `<Logo />` component ใน `src/app/login/components/Logo.tsx`**

ใช้ Kanit font family, weight 800, size 1.5rem, line-height 1.25, letter-spacing -0.02em. Render text "FaithMap" ใน Carbon Ink (#141413).

- [ ] **Step 4: รัน test เพื่อยืนยันว่าผ่านแล้ว**

รัน: `npm test -- Logo.test.tsx`
คาดหว่า: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/login/components/Logo.tsx src/app/login/components/__tests__/Logo.test.tsx
git commit -m "feat: add Logo component for login page"
```

---

### Task 2: สร้าง LoginForm component

**ไฟล์:**
- สร้าง: `src/app/login/components/LoginForm.tsx`
- สร้าง: `src/app/login/components/__tests__/LoginForm.test.tsx`

**Interfaces:**
- ใช้: Button component (ตรวจสอบ fm-btn-lime token หรือสร้างใหม่ถ้ายังไม่มี)
- สร้าง: `<LoginForm />` component พร้อม LINE Login button และ fallback links

- [ ] **Step 1: เขียน test ที่ยังไม่ผ่าน**

```typescript
// src/app/login/components/__tests__/LoginForm.test.tsx
import { render, screen } from '@testing-library/react'
import LoginForm from '../LoginForm'

describe('LoginForm', () => {
  it('renders LINE Login button with correct styling', () => {
    render(<LoginForm />)
    const lineButton = screen.getByRole('button', { name: /เข้าสู่ระบบด้วย LINE/i })
    expect(lineButton).toBeInTheDocument()
    expect(lineButton).toHaveClass('bg-lime')
    expect(lineButton).toHaveClass('min-h-[48px]')
  })

  it('renders fallback link to email login', () => {
    render(<LoginForm />)
    const fallbackLink = screen.getByRole('link', { name: /เข้าสู่ระบบด้วยอีเมล/i })
    expect(fallbackLink).toBeInTheDocument()
    expect(fallbackLink).toHaveAttribute('href', '/login/email')
  })

  it('renders registration link', () => {
    render(<LoginForm />)
    const registerLink = screen.getByRole('link', { name: /สมัครสมาชิกใหม่/i })
    expect(registerLink).toBeInTheDocument()
    expect(registerLink).toHaveAttribute('href', '/register')
  })
})
```

- [ ] **Step 2: รัน test เพื่อยืนยันว่ายังไม่ผ่าน**

รัน: `npm test -- LoginForm.test.tsx`
คาดหว่า: FAIL พร้อมข้อความ "Cannot find module '../LoginForm'"

- [ ] **Step 3: Implement `<LoginForm />` component ใน `src/app/login/components/LoginForm.tsx`**

Render:
- LINE Login button พร้อม fm-btn-lime token (#c8ff00 bg, #141413 text, 2px solid #141413 border, 4px 4px 0px #141413 shadow, 48px height, 14px rounded)
- Divider พร้อม 2px solid #141413
- Fallback link ไป /login/email (Noto Sans Thai 500, 0.875rem)
- Registration link ไป /register (Noto Sans Thai 500, 0.875rem)
- Placeholder LINE Login handler (console.log ชั่วคราว)

- [ ] **Step 4: รัน test เพื่อยืนยันว่าผ่านแล้ว**

รัน: `npm test -- LoginForm.test.tsx`
คาดหว่า: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/login/components/LoginForm.tsx src/app/login/components/__tests__/LoginForm.test.tsx
git commit -m "feat: add LoginForm component with LINE Login button"
```

---

### Task 3: สร้าง login page route

**ไฟล์:**
- สร้าง: `src/app/login/page.tsx`
- สร้าง: `src/app/login/__tests__/page.test.tsx`

**Interfaces:**
- ใช้: `<Logo />` และ `<LoginForm />` components
- สร้าง: `/login` route page

- [ ] **Step 1: เขียน test ที่ยังไม่ผ่าน**

```typescript
// src/app/login/__tests__/page.test.tsx
import { render, screen } from '@testing-library/react'
import LoginPage from '../page'

describe('Login Page', () => {
  it('renders login page with Logo and LoginForm', () => {
    render(<LoginPage />)
    expect(screen.getByText('FaithMap')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /เข้าสู่ระบบด้วย LINE/i })).toBeInTheDocument()
  })

  it('renders tagline text', () => {
    render(<LoginPage />)
    expect(screen.getByText('ระบบบริหารพันธกิจคริสตจักร')).toBeInTheDocument()
    expect(screen.getByText('รายงานพันธกิจบ้าน')).toBeInTheDocument()
  })

  it('has correct background color', () => {
    render(<LoginPage />)
    const container = screen.getByTestId('login-page')
    expect(container).toHaveClass('bg-studio-ice')
  })
})
```

- [ ] **Step 2: รัน test เพื่อยืนยันว่ายังไม่ผ่าน**

รัน: `npm test -- page.test.tsx`
คาดหว่า: FAIL พร้อมข้อความ "Cannot find module '../page'"

- [ ] **Step 3: Implement login page ใน `src/app/login/page.tsx`**

ใช้ Cool Studio Ice (#f0f4f8) background พร้อม dot pattern. Render:
- `<Logo />` component พร้อม margin ด้านบน 24px
- Tagline ใน Noto Sans Thai 500, 1rem, line-height 1.65
- `<LoginForm />` component
- Footer text "© 2025 FaithMap" ใน Zinc Studio Ink (#27272a)
- Center container พร้อม padding 24px (mobile), 48px (desktop)

- [ ] **Step 4: รัน test เพื่อยืนยันว่าผ่านแล้ว**

รัน: `npm test -- page.test.tsx`
คาดหว่า: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/login/page.tsx src/app/login/__tests__/page.test.tsx
git commit -m "feat: add login page route with Logo and LoginForm"
```

---

### Task 4: ตรวจสอบ Tailwind tokens

**ไฟล์:**
- แก้ไข: `tailwind.config.ts` (ถ้าจำเป็น)
- Test: ตรวจสอบด้วยตนเอง

**Interfaces:**
- ใช้: tailwind.config.ts ที่มีอยู่แล้ว
- สร้าง: Verified design tokens

- [ ] **Step 1: ตรวจสอบ design tokens ใน `tailwind.config.ts`**

ตรวจสอบว่า tokens เหล่านี้มีอยู่ใน theme.extend:
- colors: acid-lime (#c8ff00), carbon-ink (#141413), studio-ice (#f0f4f8), zinc-ink (#27272a)
- fontFamily: kanit, noto-sans-thai, jetbrains-mono
- boxShadow: 4px offset สำหรับ Neo-Brutalist style

- [ ] **Step 2: เพิ่ม tokens ที่ขาดหายไปถ้าจำเป็น**

ถ้า token ใดไหนขาดหายไป เพิ่มลงใน theme.extend ตามค่าใน DESIGN.md

- [ ] **Step 3: รัน typecheck**

รัน: `npm run typecheck`
คาดหว่า: ไม่มี TypeScript errors

- [ ] **Step 4: Commit**

```bash
git add tailwind.config.ts
git commit -m "chore: verify and add design tokens for login page"
```

---

### Task 5: สร้าง placeholder routes สำหรับ fallback และ registration

**ไฟล์:**
- สร้าง: `src/app/login/email/page.tsx` (placeholder)
- สร้าง: `src/app/register/page.tsx` (placeholder)

**Interfaces:**
- ใช้: ไม่มี
- สร้าง: Placeholder routes

- [ ] **Step 1: สร้าง `/login/email` placeholder page**

สร้าง page ง่ายๆ พร้อม text "Email/Password Login - Coming Soon" ใช้ design tokens เดียวกัน

- [ ] **Step 2: สร้าง `/register` placeholder page**

สร้าง page ง่ายๆ พร้อม text "Registration - Coming Soon" ใช้ design tokens เดียวกัน

- [ ] **Step 3: ตรวจสอบว่า routes สามารถเข้าถึงได้**

รัน: `npm run build` และตรวจสอบ build output สำหรับ route registration

- [ ] **Step 4: Commit**

```bash
git add src/app/login/email/page.tsx src/app/register/page.tsx
git commit -m "feat: add placeholder routes for email login and registration"
```

---

### Task 6: รัน accessibility และ visual checks

**ไฟล์:**
- Test: ตรวจสอบด้วยตนเองใน browser

**Interfaces:**
- ใช้: Built login page
- สร้าง: Verified accessibility และ visual compliance

- [ ] **Step 1: เริ่ม dev server**

รัน: `npm run dev`

- [ ] **Step 2: Navigate ไป `/login` ใน browser**

เปิด http://localhost:3000/login

- [ ] **Step 3: ตรวจสอบ mobile viewport ที่ 390px width**

ตรวจสอบ:
- ปุ่ม LINE Login เต็มความกว้าง container โดยไม่มี horizontal scroll
- ทุก touch target มีความสูงอย่างน้อย 48px
- ตัวอักษรอ่านง่ายที่ 16px ขั้นต่ำ

- [ ] **Step 4: ตรวจสอบ keyboard navigation**

Tab ผ่าน interactive elements และตรวจสอบ:
- Focus ring มองเห็น (3px solid #1d4ed8 พร้อม offset 2px)
- Focus order เป็นลำดับที่ถูกต้อง (LINE button → fallback link → register link)

- [ ] **Step 5: ตรวจสอบ contrast ratios**

ใช้ browser dev tools Lighthouse accessibility audit:
- ทุก text ผ่าน WCAG AA contrast
- ปุ่ม LINE Lime bg + Ink text ผ่าน (14.6:1)

- [ ] **Step 6: Commit fixes ถ้ามี**

```bash
git add src/app/login/
git commit -m "fix: accessibility and visual polish for login page"
```

---

### Task 7: ตรวจสอบครั้งสุดและ typecheck

**ไฟล์:**
- Test: Build และ typecheck

**Interfaces:**
- ใช้: Complete login page implementation
- สร้าง: Verified build

- [ ] **Step 1: รัน typecheck**

รัน: `npm run typecheck`
คาดหว่า: ไม่มี TypeScript errors

- [ ] **Step 2: รัน build**

รัน: `npm run build`
คาดหว่า: Build สำเร็จโดยไม่มี errors

- [ ] **Step 3: รัน linter**

รัน: `npm run lint` (ถ้ามี configure)
คาดหว่า: ไม่มี linting errors

- [ ] **Step 4: Commit ครั้งสุด**

```bash
git add .
git commit -m "feat: complete login page implementation with LINE Login primary action"
```
