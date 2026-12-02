import { Hanzi } from './Hanzi';

export function GrammarHeader() {
  return <header className="hanzi-page-header grammar-page-header">
    <h1>
      <Hanzi>语法</Hanzi>
      <span aria-hidden="true" className="hanzi-title-separator">·</span>
      <span>Yǔfǎ</span>
      <span aria-hidden="true" className="hanzi-title-separator">·</span>
      <span className="hanzi-title-translation">Gramática</span>
    </h1>
  </header>;
}
