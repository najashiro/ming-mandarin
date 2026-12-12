import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import '@/app/dialogue-speakers.css';
import './oral-rehearsal.css';
import { SiteShell, LessonHeader } from '@/components/SiteShell';
import { OralRehearsal } from '@/components/rehearsals/OralRehearsal';
import { PlaceRehearsal } from '@/components/rehearsals/PlaceRehearsal';
import dialogue from '@/data/rehearsals/oral-final.json';
import audioManifest from '@/data/rehearsals/oral-final-audio.json';
import barranco from '@/data/rehearsals/barranco-oral.json';
import barrancoAudio from '@/data/rehearsals/barranco-oral-audio.json';
import barrancoMedia from '@/data/rehearsals/barranco-practice-media.json';

// Unlisted, not authenticated. Never add this dataset to curriculum/search/sitemap exports.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Ensayo oral · Míng',
  description: 'Espacio de práctica oral por enlace.',
  robots: { index: false, follow: false, nocache: true, noarchive: true, nosnippet: true, googleBot: { index: false, follow: false, noimageindex: true } },
  referrer: 'no-referrer',
};

type AudioEntry = { src: string; hanzi: string; pinyin: string };
type SongMedia = { src: string; title: string; durationSeconds?: number; textFingerprint: string; description?: string };
type PracticeMedia = {
  fullAudio: { src: string; textFingerprint: string };
  song?: SongMedia;
  popSong?: SongMedia;
};

export default async function OralRehearsalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug === barranco.slug) {
    const media = barrancoMedia as PracticeMedia;
    const validMedia = (clip: { src: string; textFingerprint: string }) =>
      clip.textFingerprint === barrancoAudio.textFingerprint && /^\/audio\/barranco-oral\/[a-f0-9]{64}\.mp3$/.test(clip.src);
    const fullAudioSrc = validMedia(media.fullAudio) ? media.fullAudio.src : undefined;
    const songs = [media.popSong, media.song].filter(
      (clip): clip is SongMedia => Boolean(clip && validMedia(clip)),
    );
    const clips = barrancoAudio.clips as Record<string, AudioEntry>;
    const turns = barranco.turns.map(turn => {
      const clip = clips[turn.id];
      const audioSrc = clip?.hanzi === turn.hanzi && clip.pinyin === turn.pinyin && /^\/audio\/barranco-oral\/[a-f0-9]{64}\.mp3$/.test(clip.src) ? clip.src : undefined;
      return { ...turn, audioSrc };
    });
    return <SiteShell><main>
      <LessonHeader eyebrow="EXAMEN ORAL · BÁSICO 3" title="Puente de los Suspiros" description="Seis oraciones para practicar tu presentación de Barranco, en el orden que elegiste." />
      <PlaceRehearsal turns={turns} returnPath={`/ensayo/${slug}`} fullAudioSrc={fullAudioSrc} songs={songs} />
    </main></SiteShell>;
  }
  if (slug !== dialogue.slug) notFound();
  const audioByTurn = audioManifest.clips as Record<string, AudioEntry>;
  const turns = dialogue.turns.map(turn => {
    const clip = audioByTurn[turn.id];
    const audioSrc = clip?.hanzi === turn.hanzi && clip.pinyin === turn.pinyin && /^\/audio\/oral-final\/[a-f0-9]{64}\.mp3$/.test(clip.src) ? clip.src : undefined;
    return { ...turn, audioSrc };
  });
  return <SiteShell><main>
    <LessonHeader eyebrow="ENSAYO · ENLACE NO LISTADO" title={dialogue.title} description="You Shiluo y Shen Bowen · 29 intervenciones para practicar antes del examen." />
    <OralRehearsal speakers={dialogue.speakers} turns={turns} returnPath={`/ensayo/${slug}`} />
  </main></SiteShell>;
}
