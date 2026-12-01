import Image from 'next/image';
import './game-catalog-artwork.css';

const covers = {
  triple: '/images/games/covers/reto-triple-editorial.webp',
  mixed: '/images/games/covers/reto-mixto-editorial.webp',
  vocabulary: '/images/games/covers/vocabulario-mix-editorial.webp',
} as const;

export function GameCatalogArtwork({ kind }: { kind: keyof typeof covers }) {
  return <div className={`game-thumbnail catalog-artwork catalog-artwork-${kind}`} aria-hidden="true">
    <Image
      src={covers[kind]}
      alt=""
      fill
      unoptimized
      loading={kind === 'triple' ? 'eager' : 'lazy'}
      fetchPriority={kind === 'triple' ? 'high' : undefined}
      sizes="(max-width: 600px) calc(100vw - 70px), (max-width: 648px) calc(50vw - 70px), (max-width: 800px) 254px, (max-width: 950px) calc(50vw - 76px), (max-width: 1220px) calc(33.333vw - 73px), 334px"
    />
  </div>;
}
