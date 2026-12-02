import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans_Thai } from 'next/font/google';
import './globals.css';

// One Thai-first family for everything: legible tone marks, steady weights, numerals that align.
const plexThai = IBM_Plex_Sans_Thai({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'FaithMap — ระบบบริหารพันธกิจบ้าน จ.กาฬสินธุ์',
  description:
    'FaithMap ช่วยผู้นำกลุ่มพันธกิจบ้านส่งรายงานประจำสัปดาห์ได้ง่ายใน 3 ขั้นตอน ดูภาพรวม 18 อำเภอกาฬสินธุ์ และสรุปประชุมวันอาทิตย์ 20:30 น.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#faf9f6',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={plexThai.variable}>
      <body className="min-h-screen bg-fm-canvas text-fm-ink antialiased">
        {children}
      </body>
    </html>
  );
}
