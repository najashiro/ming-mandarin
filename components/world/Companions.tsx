'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { choices, isQuest, missions, type Activity } from './companion-missions';
import type { CompanionController } from './companion-controller';
import { Icon, type IconName } from './Icons';
import { Portrait } from './Portrait';
import { lines } from './lines';
import './companions.css';

export { createCompanions, blockedId, type CompanionController } from './companion-controller';
type Props = { controller: CompanionController };
type Snapshot = ReturnType<CompanionController['get']>;
type Panel = Props & { state: Snapshot };
const labels: Record<Activity, string> = {
  chat: 'Chat escrito',
  voice: 'Voz de proximidad',
  intro: missions.intro.title,
  market: missions.market.title,
};
const icons: Record<Activity, IconName> = { chat: 'chat', voice: 'mic', intro: 'profile', market: 'bag' };
const descriptions: Record<Activity, string> = {
  chat: 'Escriban mensajes entre los dos. Al salir se borra la conversación. Evita compartir datos personales.',
  voice:
    'La voz se oye a menos de 10 m. Tu compañero puede conocer tu dirección IP al conectarse. Activa el micrófono solo si confías en él.',
  intro: 'Representen a dos estudiantes que se conocen en la universidad.',
  market: 'Negocien el precio de las fresas y cierren la compra juntos.',
};
function Hub({ controller: c, state: s }: Panel) {
  return (
    <>
      <div className="cp-contacts" role="group" aria-label="Compañeros en la sala">
        <button aria-pressed={!s.peer} onClick={() => c.open()}>
          <Icon name="profile" /> Con guía
        </button>
        {s.people.map((p) => (
          <button key={p.id} aria-pressed={s.peer?.id === p.id} onClick={() => c.open(p)}>
            <Portrait avatar={p.avatar} /> {p.name}
          </button>
        ))}
      </div>
      {s.blocked ? (
        <div className="cp-banner">
          <Icon name="lock" /> Jugador bloqueado
        </div>
      ) : (
        <>
          <p className="cp-desc">
            {s.peer
              ? 'Elige una actividad. Tu compañero decide si acepta.'
              : 'Practica con un personaje del juego o elige a un compañero conectado.'}
          </p>
          {s.peer && (
            <div className="cp-row">
              <button className="cp-soft" onClick={() => c.start('chat')}>
                <Icon name="chat" /> Chat escrito
              </button>
              <button className="cp-soft" onClick={() => c.start('voice')}>
                <Icon name="mic" /> Invitar por voz
              </button>
            </div>
          )}
          <div className="cp-subtitle">Misiones en pareja</div>
          {(['intro', 'market'] as const).map((id) => (
            <button className={'cp-quest cp-' + id} onClick={() => c.start(id)} key={id}>
              <span>
                <Icon name={icons[id]} />
              </span>
              <strong>
                {labels[id]}
                <small>
                  {missions[id].level} · {missions[id].turns.length} turnos
                </small>
              </strong>
              <b>¥{missions[id].prize}</b>
              <Icon name="next" />
            </button>
          ))}
          <small>Cada misión paga una vez al día, también con guía.</small>
        </>
      )}
      <button className="cp-quiet" aria-pressed={s.quiet} onClick={c.toggleQuiet}>
        <span aria-hidden="true" /> Pausar invitaciones sociales
      </button>
    </>
  );
}
function Invite({ controller: c, state: s }: Panel) {
  const incoming = s.phase === 'incoming';
  return (
    <>
      <div className="cp-invite">
        <Portrait avatar={incoming ? s.peer!.avatar : c.me.avatar} />
        <span>
          <Icon name={icons[s.activity]} />
        </span>
        <Portrait avatar={incoming ? c.me.avatar : s.peer!.avatar} />
      </div>
      <strong className="cp-heading">
        {incoming ? s.peer?.name + ' te invita' : 'Esperando a ' + s.peer?.name + '…'}
      </strong>
      <p className="cp-desc">{descriptions[s.activity]}</p>
      <div className="cp-row">
        <button className="cp-soft" onClick={c.close}>
          {incoming ? 'Rechazar' : 'Cancelar'}
        </button>
        {incoming && (
          <button className="cp-action" onClick={c.accept}>
            <Icon name="check" /> Aceptar
          </button>
        )}
      </div>
    </>
  );
}
function Conversation({ controller: c, state: s }: Panel) {
  const [draft, setDraft] = useState('');
  const [help, setHelp] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  const scripted = isQuest(s.activity) ? missions[s.activity] : undefined;
  const prompt = scripted?.turns[s.turn];
  const mine = s.seat === s.turn % 2;
  const partner = s.peer?.name || scripted?.roles[0] || 'Guía';
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [s.log, help]);
  return (
    <>
      {scripted && (
        <div className="cp-progress">
          <b>{scripted.roles[s.seat]}</b>
          <progress max={scripted.turns.length} value={s.turn} />
          <span>
            {s.turn}/{scripted.turns.length}
          </span>
          <button aria-pressed={help} aria-label="Ayuda en pinyin y español" onClick={() => setHelp(!help)}>
            <Icon name="clue" />
          </button>
        </div>
      )}
      <div className="cp-messages" role="log" ref={scroll} aria-label="Conversación">
        {!s.log.length && (
          <small>
            {scripted
              ? 'La conversación empieza aquí.'
              : 'Escribe en chino para practicar. Evita enviar datos personales.'}
          </small>
        )}
        {s.log.map((entry, i) => (
          <div key={entry.at + '-' + i} data-own={entry.own}>
            <small>{entry.own ? 'Tú' : partner}</small>
            {entry.line ? (
              <button onClick={() => c.replay(entry.line!, !!entry.player)} lang="zh-CN">
                <span>
                  {entry.text}
                  {help && (
                    <small lang="es">
                      {lines[entry.line].py}
                      <br />
                      {lines[entry.line].es}
                    </small>
                  )}
                </span>
                <Icon name="replay" />
              </button>
            ) : (
              <span dir="auto">{entry.text}</span>
            )}
          </div>
        ))}
      </div>
      {s.phase === 'complete' ? (
        <>
          <div className="cp-banner">
            <Icon name="trophy" />
            <span>
              ¡Misión cumplida!
              <small>{s.reward ? '+' + s.reward + ' yuanes' : 'Ya cobraste el premio de hoy'}</small>
            </span>
          </div>
          <button className="cp-action" onClick={c.close}>
            Volver a Pekín
          </button>
        </>
      ) : scripted && prompt ? (
        mine ? (
          <>
            <div className="cp-instruction">Tu turno · {prompt[0]}</div>
            <div className="cp-options">
              {choices(prompt, s.key, s.turn).map((id) => (
                <button
                  className="cp-answer"
                  key={s.turn + id}
                  lang="zh-CN"
                  onClick={() => {
                    setHelp(false);
                    c.answer(id, help);
                  }}
                >
                  <span>
                    {lines[id].zh}
                    {help && (
                      <small lang="es">
                        {lines[id].py}
                        <br />
                        {lines[id].es}
                      </small>
                    )}
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="cp-instruction">Turno de {partner}…</div>
        )
      ) : (
        <form
          className="cp-compose"
          onSubmit={(event) => {
            event.preventDefault();
            if (c.write(draft)) setDraft('');
          }}
        >
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Escribe un mensaje"
            aria-label="Escribe un mensaje"
            maxLength={160}
            enterKeyHint="send"
            autoComplete="off"
            dir="auto"
          />
          <button className="cp-action" type="submit" disabled={!draft.trim()} aria-label="Enviar mensaje">
            <Icon name="next" />
          </button>
        </form>
      )}
    </>
  );
}
function Talk({ controller: c, state: s }: Panel) {
  return (
    <button
      className="cp-talk"
      aria-label="Mantén pulsado para hablar"
      aria-pressed={s.talking}
      disabled={s.metres >= 10}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        c.hold(true);
      }}
      onPointerUp={() => c.hold(false)}
      onPointerCancel={() => c.hold(false)}
      onLostPointerCapture={() => c.hold(false)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          c.hold(true);
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') c.hold(false);
      }}
      onBlur={() => c.hold(false)}
    >
      <Icon name={s.talking ? 'wave' : 'mic'} />
      {s.mini
        ? null
        : s.metres >= 10
          ? 'Acércate para hablar'
          : s.talking
            ? 'Hablando…'
            : 'Mantén para hablar'}
    </button>
  );
}
function Voice({ controller: c, state: s }: Panel) {
  return (
    <>
      <div className="cp-listening" data-speaking={s.hearing && !s.muted && s.metres < 10}>
        <Portrait avatar={s.peer!.avatar} />
        <b>
          {s.peer?.name} · {s.metres} m
        </b>
      </div>
      {s.call === 'off' && (
        <>
          <p className="cp-desc">
            {descriptions.voice} Se usa STUN de Cloudflare para encontrar la conexión. Solo se transmite
            mientras mantengas pulsado.
          </p>
          <button className="cp-action" onClick={c.mic}>
            <Icon name="mic" /> Activar mi micrófono
          </button>
        </>
      )}
      {s.call === 'permission' && <p className="cp-desc">Autoriza el micrófono en tu navegador.</p>}
      {s.call === 'waiting' && <p className="cp-desc">Esperando el micrófono de tu compañero…</p>}
      {s.call === 'connecting' && <p className="cp-desc">Conectando la llamada…</p>}
      {s.call === 'error' && <p className="cp-desc">{s.detail}</p>}
      {s.call === 'unmute' && (
        <button className="cp-action" onClick={c.listen}>
          <Icon name="replay" /> Escuchar
        </button>
      )}
      {s.call === 'connected' && (
        <>
          <Talk state={s} controller={c} />
          <button className="cp-soft" onClick={c.minimize}>
            Caminar con la llamada
          </button>
        </>
      )}
      <button className="cp-danger" onClick={c.close}>
        Finalizar llamada
      </button>
    </>
  );
}

function Safety({ controller: c, state: s, back }: Panel & { back: () => void }) {
  const [reason, setReason] = useState('Acoso');
  const [detail, setDetail] = useState('');
  const [result, setResult] = useState('');
  const [uploading, wait] = useState(false);
  const [sent, markSent] = useState(false);
  const peer = s.peer!;
  const report = () =>
    new File(
      [
        JSON.stringify(
          {
            created: new Date().toISOString(),
            game: 'Míng World',
            player: peer.name,
            session: peer.id,
            reason,
            detail,
            messages: s.log.slice(-12).map(({ own, text, at }) => ({
              from: own ? 'Yo' : peer.name,
              text,
              at: new Date(at).toISOString(),
            })),
          },
          null,
          2,
        ),
      ],
      ['ming-informe', Date.now()].join('-') + '.txt',
      { type: 'text/plain' },
    );
  function save() {
    const file = report();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    setResult('Informe preparado. Puedes enviarlo personalmente al responsable de la sala.');
  }
  async function submitReport() {
    if (uploading || sent) return;
    wait(true);
    try {
      const { reportPlayer } = await import('./club-cloud');
      await reportPlayer(JSON.parse(await report().text()));
      markSent(true);
      setResult('Informe enviado al administrador del juego. Puedes bloquear al jugador ahora.');
    } catch {
      setResult('No se pudo enviar. Puedes descargar el informe.');
    } finally {
      wait(false);
    }
  }
  async function share() {
    const file = report();
    try {
      if (!navigator.canShare?.({ files: [file] })) return save();
      await navigator.share({ files: [file], title: 'Informe de Míng World' });
    } catch {
      setResult('Puedes descargar una copia para enviarla tú mismo.');
    }
  }
  return (
    <>
      <div className="cp-row">
        <button className="cp-soft" onClick={c.mute}>
          {s.muted ? 'Oír de nuevo' : 'Silenciar'}
        </button>
        <button
          className="cp-danger"
          onClick={() => {
            c.block();
            back();
          }}
        >
          {s.blocked ? 'Desbloquear' : 'Bloquear'}
        </button>
      </div>
      <div className="cp-subtitle">Reportar a {peer.name}</div>
      <select
        className="cp-field"
        aria-label="Motivo del reporte"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      >
        {['Acoso', 'Contenido inapropiado', 'Mensajes repetitivos', 'Otro'].map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
      <textarea
        className="cp-field"
        rows={2}
        value={detail}
        maxLength={300}
        aria-label="Detalles del reporte"
        onChange={(e) => setDetail(e.target.value)}
        placeholder="Describe lo sucedido"
      />
      <small>
        Incluye el alias, la sesión y hasta 12 mensajes recientes. El audio nunca se graba. Tú eliges si lo
        compartes con el responsable de la sala.
      </small>
      <div className="cp-row">
        <button className="cp-action" disabled={sent || uploading} onClick={submitReport}>
          {sent ? 'Enviado' : uploading ? 'Enviando…' : 'Enviar al administrador'}
        </button>
      </div>
      <div className="cp-row">
        <button className="cp-soft" onClick={save}>
          Descargar informe
        </button>
        {typeof navigator.share === 'function' && (
          <button className="cp-soft" onClick={share}>
            Compartir…
          </button>
        )}
      </div>
      {result && <small role="status">{result}</small>}
      <button className="cp-link" onClick={back}>
        Volver
      </button>
    </>
  );
}

function SocialDialog({ controller: c, state: s }: Panel) {
  const [safety, setSafety] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const refresh = () => {
      const v = window.visualViewport;
      if (!root.current || !v) return;
      root.current.style.height = v.height + 'px';
      root.current.style.top = v.offsetTop + 'px';
    };
    const v = window.visualViewport;
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        c.close();
      }
    };
    v?.addEventListener('resize', refresh);
    v?.addEventListener('scroll', refresh);
    window.addEventListener('keydown', escape, true);
    refresh();
    return () => {
      v?.removeEventListener('resize', refresh);
      v?.removeEventListener('scroll', refresh);
      window.removeEventListener('keydown', escape, true);
    };
  }, [c]);
  const title = safety ? 'Seguridad' : s.phase === 'hub' ? 'Compañeros' : labels[s.activity];
  return (
    <div className="cp-shade" lang="es" ref={root}>
      <section role="dialog" aria-modal="true" aria-label={title} className="cp-panel">
        <header>
          <div>
            <h2>{title}</h2>
            {s.peer && !safety && s.phase !== 'hub' && (
              <small>
                {s.peer.name}
                {s.muted && ' · Silenciado'}
              </small>
            )}
          </div>
          {s.peer && (
            <button
              className="cp-safety"
              aria-label="Silenciar, bloquear o reportar"
              onClick={() => {
                c.hold(false);
                setSafety(!safety);
              }}
            >
              <Icon name="lock" />
            </button>
          )}
          <button className="cp-close" aria-label="Cerrar compañeros" onClick={c.close}>
            <Icon name="close" />
          </button>
        </header>
        {safety && s.peer ? (
          <Safety state={s} controller={c} back={() => setSafety(false)} />
        ) : (
          <>
            {s.phase === 'hub' && <Hub state={s} controller={c} />}
            {(s.phase === 'incoming' || s.phase === 'waiting') && <Invite state={s} controller={c} />}
            {(s.phase === 'active' || s.phase === 'complete') &&
              (s.activity === 'voice' ? (
                <Voice state={s} controller={c} />
              ) : (
                <Conversation state={s} controller={c} />
              ))}
            {s.notice && (
              <div className="cp-notice" role="status">
                {s.notice}
              </div>
            )}
            {s.phase === 'ended' && (
              <button className="cp-action" onClick={() => c.open()}>
                Volver a compañeros
              </button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
export function Companions({ controller: c }: Props) {
  const s = useSyncExternalStore(c.subscribe, c.get, c.get);
  if (s.phase === 'closed') return null;
  if (s.mini)
    return (
      <div className="cp-mini" lang="es">
        <button aria-label="Volver a la llamada" onClick={() => c.open()}>
          <Portrait avatar={s.peer?.avatar || 0} />
          <span>
            {s.peer?.name}
            <small>{s.phase === 'ended' || s.call === 'error' ? 'Finalizada' : s.metres + ' m'}</small>
          </span>
        </button>
        {s.call === 'connected' && <Talk state={s} controller={c} />}
        <button aria-label="Colgar" onClick={c.close}>
          <Icon name="close" />
        </button>
      </div>
    );
  return <SocialDialog state={s} controller={c} key={s.key || s.phase} />;
}
