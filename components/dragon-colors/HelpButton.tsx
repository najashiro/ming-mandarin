export function HelpButton({ onOpen, disabled = false, compact = false }: {
  onOpen: () => void; disabled?: boolean; compact?: boolean;
}) {
  return <button type="button" className={'dc-help-button' + (compact ? ' dc-help-compact' : '')}
    disabled={disabled} aria-label="Ayuda de frases" aria-haspopup="dialog" onClick={event => {
      event.currentTarget.focus({ preventScroll: true });
      onOpen();
    }}>
    <span aria-hidden="true">?</span>{!compact && 'Ayuda'}
  </button>;
}
