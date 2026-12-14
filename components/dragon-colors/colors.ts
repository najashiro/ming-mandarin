// The first four words reuse Míng's Lesson 7 vocabulary recordings. The last
// two are supplemental game words with the recording credits in public/audio.
export const COLORS = [
  { id: 'cinnabar', hanzi: '红色', hex: '#d63d31', audio: '/audio/mandarin/l7-2f0bb1f4bf7a51b2.mp3' },
  { id: 'jade', hanzi: '绿色', hex: '#299657', audio: '/audio/mandarin/l7-0ab7d327c881468d.mp3' },
  { id: 'pearl', hanzi: '白色', hex: '#f6f3e8', audio: '/audio/mandarin/l7-3c1cc310c31becc2.mp3' },
  { id: 'ink', hanzi: '黑色', hex: '#25272d', audio: '/audio/mandarin/l7-bc522853851ba8f5.mp3' },
  { id: 'lapis', hanzi: '蓝色', hex: '#326bce', audio: '/audio/dragon-colors/lapis.mp3' },
  { id: 'peony', hanzi: '粉色', hex: '#f5a0c6', audio: '/audio/dragon-colors/peony.mp3' },
];

export const LEVEL_COUNTS = { easy: 3, medium: 4, hard: 6 } as const;
