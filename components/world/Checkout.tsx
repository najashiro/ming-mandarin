import { useState, useEffect, useRef } from 'react';
import { lines } from './lines';
import { Icon } from './Icons';
import { listen, speechEngine } from './media';
import { learningEvent } from './learning';

// Mandarin turns and glosses from L7 (DLG-L7-2, PH-L7-40e448eeb2e66320),
// L2–3 drinks and L4 plans. All audio is from the existing Míng archive.
const counter = {
  ...lines,
  fitting: {
    zh: '您看这件怎么样？',
    py: 'Nín kàn zhè jiàn zěnmeyàng?',
    es: '¿Qué le parece este?',
    src: '/audio/mandarin/l7-e772f96ac451f577.mp3',
  },
  fits: {
    zh: '这件不错。',
    py: 'Zhè jiàn búcuò.',
    es: 'Esta está bastante bien.',
    src: '/audio/mandarin/l7-d4074f7403c560aa.mp3',
  },
  expensive: {
    zh: '太贵了！',
    py: 'Tài guì le!',
    es: '¡Es demasiado caro!',
    src: '/audio/mandarin/l7-e6921dc9b41f1965.mp3',
  },
  drink: {
    zh: '你要什么饮料？',
    py: 'Nǐ yào shénme yǐnliào?',
    es: '¿Qué bebida quieres?',
    src: '/audio/mandarin/example-d7cf68ed3445e3d4.mp3',
  },
  tea: { zh: '我要茶。', py: 'Wǒ yào chá.', es: 'Quiero té.', src: '/audio/mandarin/l3-s-5cd849192f.mp3' },
  coffee: {
    zh: '我要咖啡。',
    py: 'wǒ yào kāfēi.',
    es: 'Quiero café.',
    src: '/audio/mandarin/vocab-7ed07f99e762857a8aaa.mp3',
  },
};
type Key = keyof typeof counter;
const options = {
  shop: ['fitting', 'fits', 'expensive'],
  film: ['goToMovie', 'greatIdea', 'noTime'],
  cafe: ['drink', 'tea', 'coffee'],
} as const;
export function Checkout({
  kind,
  price,
  onAccept,
  onClose,
}: {
  kind: keyof typeof options;
  price: number;
  onAccept: () => void;
  onClose: () => void;
}) {
  const [question, yes, no] = options[kind];
  const [selection, choose] = useState<Key | null>(null),
    [help, hint] = useState(false),
    [speaking, say] = useState(false),
    [notice, tell] = useState('');
  const audio = useRef<HTMLAudioElement>(null),
    cancel = useRef<(() => void) | null>(null);
  function play(id: Key) {
    const a = audio.current;
    if (!a) return;
    a.src = id === 'pay' ? '/audio/world/player/pay.mp3' : counter[id].src;
    void a.play().catch(() => {});
  }
  useEffect(() => {
    const a = audio.current;
    play(question);
    return () => {
      cancel.current?.();
      a?.pause();
    };
  }, [question]);
  function pick(key: Key, voice = false) {
    cancel.current?.();
    say(false);
    tell('');
    choose(key);
    play(key);
    learningEvent(voice ? 'voice' : 'talk', counter[question].zh, true, help);
  }
  function mic() {
    const engine = speechEngine();
    if (!engine) return tell('Tu navegador no ofrece dictado. Toca una respuesta.');
    if (speaking) {
      cancel.current?.();
      say(false);
      return;
    }
    say(true);
    audio.current?.pause();
    tell('Di una de las dos frases. El navegador puede procesar tu voz en línea.');
    try {
      cancel.current = listen(engine, (heard) => {
        say(false);
        const clean = (s: string) => s.replace(/[\s\p{P}]/gu, '');
        const key = [yes, no].find((id) => clean(counter[id].zh) === clean(heard));
        if (key) pick(key, true);
        else tell('Inténtalo de nuevo o elige una respuesta.');
      });
    } catch {
      say(false);
      tell('No se pudo activar el micrófono.');
    }
  }
  const canPay = selection === yes || (kind === 'cafe' && selection === no);
  function phrase(key: Key) {
    const l = counter[key];
    return (
      <span>
        <b lang="zh-Hans">{l.zh}</b>
        {help && (
          <small>
            {l.py} · {l.es}
          </small>
        )}
      </span>
    );
  }
  return (
    <div className="av-check">
      <audio ref={audio} />
      <div className="av-row">
        <button aria-label="Repetir pregunta" onClick={() => play(question)}>
          <Icon name="replay" />
          {phrase(question)}
        </button>
        <button aria-label="Ver ayuda" aria-pressed={help} onClick={() => hint(!help)}>
          <Icon name="hint" />
        </button>
      </div>
      <div className="av-picks">
        {[yes, no].map((id) => (
          <button key={id} aria-pressed={selection === id} onClick={() => pick(id)}>
            {phrase(id)}
          </button>
        ))}
      </div>
      <button className="cl-visit" onClick={mic}>
        <Icon name="mic" />
        {speaking ? 'Detener micrófono' : 'Responder por voz'}
      </button>
      {notice && <small role="status">{notice}</small>}
      {canPay && (
        <button
          className="mw-social-primary"
          onClick={() => {
            play('pay');
            onAccept();
          }}
          aria-label={'Pagar ¥' + price}
        >
          {phrase('pay')} · ¥{price}
        </button>
      )}
      <button className="mw-leave" onClick={onClose}>
        {selection === no && kind !== 'cafe' ? 'Volver sin comprar' : 'Cancelar'}
      </button>
    </div>
  );
}
