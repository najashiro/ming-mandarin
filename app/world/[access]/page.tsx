import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import World from '@/components/world/World';
import '@/components/world/world.css';

// Unlisted playtest. The link is a locator, not authentication.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: '北京 · 35号 | Míng World',
  description: 'Una aventura en mandarín por las calles de Pekín.',
  robots: { index: false, follow: false, noarchive: true, nosnippet: true, noimageindex: true },
  referrer: 'no-referrer',
  openGraph: null,
  twitter: null,
};
export default async function WorldPage({ params }: { params: Promise<{ access: string }> }) {
  if ((await params).access !== 'beijing-08a4a065c30cdbac0a74191994917d98') notFound();
  return <World />;
}
