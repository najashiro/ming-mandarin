import { Hanzi } from '@/components/Hanzi';
import { PinyinText } from '@/components/PinyinText';

export function GamesHeader() {
  return <header className="games-page-header shell">
    <h1>
      <Hanzi>游戏</Hanzi>
      <span aria-hidden="true" className="games-title-separator">·</span>
      <PinyinText>Yóuxì</PinyinText>
      <span aria-hidden="true" className="games-title-separator">·</span>
      <span className="games-title-translation">Juegos</span>
    </h1>
  </header>;
}
