import { Hanzi } from './Hanzi';

export function DialogueHeader() {
  return <header className="hanzi-page-header dialogue-page-header">
    <h1>
      <Hanzi>对话</Hanzi>
      <span aria-hidden="true" className="hanzi-title-separator">·</span>
      <span>duìhuà</span>
      <span aria-hidden="true" className="hanzi-title-separator">·</span>
      <span className="hanzi-title-translation">Diálogos</span>
    </h1>
  </header>;
}
