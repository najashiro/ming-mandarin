import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { VENDORS } from '@/data/fruit-market';
import { VENDOR_PROFILES } from '@/data/fruit-market-vendors';
import vendorAudio from '@/data/fruit-market-vendor-audio.json';
import lesson7 from '@/data/lesson7-public.json';

it('keeps all four performances aligned to the exact L7 greeting and current verified audio', () => {
  const evidence = JSON.parse(readFileSync('docs/fruit-market-vendor-audio-verification.json', 'utf8')) as {
    results: Array<{ id: string; sha256: string; audible: boolean; exactTranscript: boolean; input: string; expectedPinyin: string }>;
  };
  const source = lesson7.dialogues.find(dialogue => dialogue.id === 'DLG-L7-1')!.turns.find(turn => turn.turn === 1)!;
  expect(Object.keys(VENDOR_PROFILES).sort()).toEqual(VENDORS.map(vendor => vendor.id).sort());
  expect(new Set(Object.values(VENDOR_PROFILES).map(profile => profile.greeting.audioSrc)).size).toBe(4);
  for (const vendor of VENDORS) {
    const profile = VENDOR_PROFILES[vendor.id];
    const clip = vendorAudio.clips.find(item => item.vendorId === vendor.id)!;
    expect(profile.greeting.hanzi).toBe(source.hanzi);
    expect(profile.greeting.pinyin).toBe(source.pinyin);
    expect(profile.greeting.es).toBe(source.spanish);
    expect(profile.greeting.hanzi).toBe(clip.input);
    expect(profile.greeting.pinyin).toBe(clip.expectedPinyin);
    expect(profile.greeting.audioSrc).toBe(`/audio/${'directory' in clip ? clip.directory : 'fruit-market-vendors'}/${clip.file}`);
    const bytes = readFileSync(`public${profile.greeting.audioSrc}`);
    expect(bytes.length).toBeGreaterThan(1024);
    expect(evidence.results.find(row => row.id === clip.id), vendor.id).toMatchObject({
      input: clip.input, expectedPinyin: clip.expectedPinyin,
      audible: true, exactTranscript: true,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    });
  }
});
