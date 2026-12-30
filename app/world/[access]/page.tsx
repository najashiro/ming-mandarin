import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import World from '@/components/world/World';
import '@/components/world/world.css';

// Unlisted playtest. The link is a locator, not authentication.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: '北京 | Míng World',
  description: 'Una aventura en mandarín por las calles de Pekín.',
  robots: { index: false, follow: false, noarchive: true, nosnippet: true, noimageindex: true },
  referrer: 'no-referrer',
  openGraph: null,
  twitter: null,
};
export default async function WorldPage({ params }: { params: Promise<{ access: string }> }) {
  const { access } = await params;
  if (access === 'encuentro-42b5a718a8bf4f4993238f4627971b96') {
    const { MW_PUBLIC_KEY: key, MW_REALTIME_URL: url, MW_CHANNEL: channel } = process.env;
    // Only the online preview receives these values. Never forward a server credential.
    if (!key?.startsWith('sb_publishable_') || !url?.startsWith('https://') || !channel) notFound();
    return <World online={{ key, url, channel }} />;
  }
  if (access !== 'beijing-08a4a065c30cdbac0a74191994917d98') notFound();
  return <World />;
}
