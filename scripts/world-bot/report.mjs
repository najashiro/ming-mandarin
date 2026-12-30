import { readFile, writeFile } from 'node:fs/promises';
import { join, relative, isAbsolute } from 'node:path';

const escape = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );
const duration = (ms) => {
  const seconds = Math.round(ms / 1000);
  if (ms < 1000) return Math.round(ms) + ' ms';
  if (seconds < 60) return (ms / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 }) + ' s';
  return Math.floor(seconds / 60) + ' min ' + (seconds % 60) + ' s';
};

const labels = { ok: 'Sin incidencias', review: 'Por revisar', blocked: 'Prueba bloqueada' };
const badge = (status) => `<span class="badge ${escape(status)}">${escape(labels[status])}</span>`;
const diagnostic = (title, text) =>
  `<details class="issue" open><summary>${escape(title)}</summary><pre>${escape(text)}</pre></details>`;

async function picture(dir, shot) {
  const file = join(dir, shot.file);
  const path = relative(dir, file);
  if (isAbsolute(path) || path.startsWith('..') || !/\.(png|jpe?g|webp)$/i.test(file)) {
    throw Error('Ruta de captura no válida.');
  }
  const type = file.split('.').at(-1).toLowerCase().replace(/^jpg$/, 'jpeg');
  const data = await readFile(file, 'base64');
  return `<details class="shot"><summary>
    <img loading="lazy" alt="${escape(shot.label)}" src="data:image/${type};base64,${data}">
    <strong>${escape(shot.label)}</strong><small>${escape(shot.player)} · ${escape(shot.width)} × ${escape(shot.height)}</small>
  </summary><p>${escape(shot.step)}</p></details>`;
}

async function audioClip(dir, clip, label, phrase) {
  if (typeof clip.file !== 'string' || !/^encounter-\d+\.mp3$/.test(clip.file)) {
    throw Error('Nombre de audio no válido.');
  }
  const data = await readFile(join(dir, clip.file), 'base64');
  return `<div><small>${escape(label)} · <b>${escape(clip.voice)}</b></small>
    <audio controls preload="none" aria-label="${escape(label + ' · ' + clip.voice + ' · ' + phrase)}" src="data:audio/mpeg;base64,${data}"></audio></div>`;
}

function compareVoices(lines) {
  const [first, next] = lines;
  if (!next || first.speaker === next.speaker || first.avatar === next.avatar || first.zh !== next.zh)
    return '';
  const same = first.own.file === next.own.file;
  const changed = lines.filter((line) => line.heard.file !== line.own.file).length;
  const last = lines.at(-1);
  const previous = lines.at(-2);
  const farewell =
    lines.length >= 4 &&
    previous.zh === last.zh &&
    previous.avatar === first.avatar &&
    last.avatar === next.avatar &&
    previous.own.file !== last.own.file &&
    previous.own.voice === first.own.voice &&
    last.own.voice === next.own.voice;
  const phrase = (line) => '«<span lang="zh-Hans">' + escape(line.zh) + '</span>»';
  const comparison = same
    ? 'con la misma grabación de ' + escape(first.own.voice)
    : 'con grabaciones distintas de ' + escape(first.own.voice) + ' y ' + escape(next.own.voice);
  const received = changed
    ? 'En ' + changed + ' de ' + lines.length + ' turnos, el compañero oyó una grabación distinta.'
    : 'En cada turno, los dos dispositivos reprodujeron el mismo MP3 con la voz de quien habló. Cada reproductor corresponde a un turno.';
  return `<aside class="comparison">
    <strong>Los avatares ${escape(first.avatar)} y ${escape(next.avatar)} dijeron ${phrase(first)}${farewell && !same ? ' y ' + phrase(last) : ''}
    ${comparison}.</strong>
    <p>${received}</p></aside>`;
}

async function conversation(dir, lines) {
  if (!lines?.length) return '';
  const turns = await Promise.all(
    lines.map(async (line, i) => {
      const { speaker, listener, avatar, zh, py, es, own, heard } = line;
      const clips =
        own.file === heard.file
          ? await audioClip(dir, own, 'Lo que oyeron ' + speaker + ' y ' + listener, zh)
          : (await audioClip(dir, own, 'Lo que oyó ' + speaker, zh)) +
            (await audioClip(dir, heard, 'Lo que oyó ' + listener, zh));
      return `<section class="turn">
        <small>${i + 1} · <b>${escape(speaker)}</b> · Avatar ${escape(avatar)}</small>
        <h4 lang="zh-Hans">${escape(zh)}</h4>
        <details><summary>Pinyin y español</summary>
          <p lang="zh-Latn">${escape(py)}</p><p>${escape(es)}</p></details>
        <div class="clips">${clips}</div></section>`;
    }),
  );
  return `<h3>Conversación en la calle</h3>${compareVoices(lines)}
    <div class="exchange">${turns.join('')}</div><h3>Comprobaciones</h3>`;
}

async function section(dir, run, index, report) {
  const errors = run.steps.filter((s) => !s.ok && s.error).map((s) => diagnostic(s.title, s.error));
  const byStep = new Map();
  for (const issue of run.issues) {
    const key = [issue.player, issue.step].filter(Boolean).join(' · ');
    if (!byStep.has(key)) byStep.set(key, []);
    byStep.get(key).push(issue.detail);
  }
  for (const [title, details] of byStep) errors.push(diagnostic(title, details.join('\n')));
  const steps = run.steps
    .map(
      (s) => `<li>
    <span class="${s.ok ? 'ok' : 'review'}">${s.ok ? '✓' : '!'}</span>
    <div>${escape(s.title)}</div><small>${duration(s.ms)}</small></li>`,
    )
    .join('');
  const shots = await Promise.all(run.shots.map((shot) => picture(dir, shot)));
  const command = `pnpm bot:world --only ${run.id} --seed ${report.seed} --steps ${report.steps}`;
  const hint =
    run.status === 'blocked'
      ? 'El bot no pudo preparar la prueba. Queda pendiente comprobar este recorrido.'
      : run.status === 'review'
        ? 'Repite el recorrido para comprobar si la anomalía vuelve a ocurrir.'
        : '';
  return `<article id="ruta-${index}">
    <div class="row"><small>RECORRIDO ${String(index + 1).padStart(2, '0')} · ${duration(run.ms)}</small>${badge(run.status)}</div>
    <h2>${escape(run.title)}</h2><p>${escape(run.devices)}</p>
    ${hint ? `<p class="hint">${hint}</p>` : ''}
    ${errors.join('')}
    ${run.id === 'encounter' ? await conversation(dir, run.exchange) : ''}
    ${steps ? `<ol>${steps}</ol>` : ''}
    ${shots.length ? `<h3>Capturas <small>Selecciona una para ampliarla</small></h3><div class="gallery">${shots.join('')}</div>` : ''}
    <details class="repeat" ${hint ? 'open' : ''}><summary>Repetir este recorrido</summary><pre>${escape(command)}</pre></details>
    <a class="back" href="#inicio">Volver al resumen ↑</a>
  </article>`;
}

const css = `
*{box-sizing:border-box}html{background:#f3f2eb;color:#16372f;font:16px/1.5 system-ui,sans-serif}
body{max-width:990px;margin:auto;padding:clamp(12px,3vw,32px);overflow-wrap:anywhere}
header,article,nav{border-radius:21px;padding:clamp(17px,3.6vw,38px);margin-bottom:18px}
nav,article{background:#fffefa;border:1px solid #e2e3db}
header{background:#103e35;color:#fffcec}
.row,.brand,nav a,li{display:flex;align-items:center;gap:12px}
.row,nav a{justify-content:space-between;flex-wrap:wrap}
.brand{font-weight:700;font-size:.78rem;letter-spacing:.13em}
.brand b{border-radius:7px;background:#bc422c;padding:0 7px;color:white;font-size:22px}
header small,header p{color:#cde1d9}
h1,h2,h3,p,pre{margin:0}h1,h2{line-height:1.16;letter-spacing:-.035em}
h1{font-size:clamp(29px,5vw,48px);margin:26px 0 10px}h2{font-size:1.65rem;margin:10px 0 4px}
h3{margin:24px 0 10px}h3 small{margin-left:.4em;font-weight:400;font-size:.8rem}
p,small{color:#526962}small{font-size:.83rem}header p{margin-top:13px;font-size:.89rem}
nav{padding-block:12px}a{color:inherit;text-decoration:none}a:hover{text-decoration:underline}
nav a{padding:12px 0;font-weight:650}nav a+a,li+li{border-top:1px solid #e9e7e0}
.badge,li span{border-radius:30px;font-size:.8rem;font-weight:700;display:inline-block}
.badge{padding:5px 11px}.ok{color:#12624b;background:#e1f4e8}.review{color:#993e12;background:#ffebd9}
.blocked{color:#4f4278;background:#ece9f9}.hint{margin:14px 0}
ol{padding:0;margin:20px 0 0}li{padding:11px 0;font-size:.94rem}li span{text-align:center;flex:0 0 24px;line-height:24px}
li small{margin-left:auto;white-space:nowrap}
summary{cursor:pointer;font-weight:600}details{border-radius:12px}
.issue,.repeat{padding:12px 16px;font-size:.9rem}.issue{background:#fff2e6;color:#76371d;margin:8px 0}
pre{white-space:pre-wrap;overflow-wrap:anywhere;font: .85rem/1.55 ui-monospace,monospace;margin-top:8px}
.repeat{margin-top:20px;background:#eff3ee}.gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:12px}
.comparison{padding:14px 16px;border-radius:12px;color:#fffefa;background:#175449}
.comparison p{margin-top:4px;color:#e0f1e7;font-size:.93rem}
.turn{margin:12px 0;padding:14px 16px;border-radius:14px;background:#eef5f0;break-inside:avoid}
.turn:nth-child(even){background:#faf1df}.turn h4{margin:4px 0;font-size:1.4rem}
.turn details{font-size:.87rem}.turn details p{margin-top:5px}
.clips{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px;margin-top:12px}
.clips small{display:block;margin-bottom:5px;color:#294c43}.clips audio{display:block;width:100%;height:44px}
.shot{background:#f1f2ee;overflow:hidden}.shot summary{list-style:none;cursor:zoom-in}
.shot summary::-webkit-details-marker{display:none}.shot img{display:block;width:100%;height:238px;object-fit:contain;background:#142e29}
.shot strong,.shot small,.shot p{display:block;padding:10px 14px 0;font-size:.88rem}
.shot small{font-weight:400;padding:3px 14px 12px;font-size:.78rem}
.shot[open]{grid-column:1/-1}.shot[open] summary{cursor:zoom-out}.shot[open] img{height:auto;max-height:84vh}
.shot p{padding:0 14px 12px}.back{display:inline-block;margin-top:17px;font-size:.86rem;color:#176554}
a:focus-visible,summary:focus-visible{outline:3px solid #dd8625;outline-offset:-3px}
@media print{body{padding:0}nav,.back{display:none}article{break-before:page}li,.shot,details{break-inside:avoid}}
`;

export async function saveReport(dir, report) {
  const { runs } = report;
  const date = new Date(report.started).toLocaleString('es-PE', {
    timeZone: 'America/Lima',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const allSteps = runs.flatMap((r) => r.steps);
  const passed = allSteps.filter((s) => s.ok).length;
  const count = (status) => runs.filter((r) => r.status === status).length;
  const headline =
    runs.length === 1
      ? count('ok')
        ? 'Recorrido sin incidencias'
        : count('blocked')
          ? 'Prueba bloqueada'
          : 'Recorrido por revisar'
      : count('ok') + ' de ' + runs.length + ' recorridos sin incidencias';
  const links = runs.map(
    (r, i) => `<a href="#ruta-${i}"><span>${escape(r.title)}</span>${badge(r.status)}</a>`,
  );
  const content = await Promise.all(runs.map((r, i) => section(dir, r, i, report)));
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; media-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <title>Míng World · Informe de pruebas</title><style>${css}</style></head>
  <body id="inicio"><header>
    <div class="row"><div class="brand"><b>明</b> MÍNG WORLD · PRUEBAS</div><small>${escape(date)} · Lima</small></div>
    <h1>${headline}</h1>
    <div>${passed} de ${allSteps.length} pasos superados · ${allSteps.length - passed} pendientes de revisión · ${duration(report.ms)}</div>
    <p>Semilla ${escape(report.seed)} · ${escape(report.build || 'Versión sin identificar')}</p>
  </header><nav aria-label="Ir a un recorrido">${links.join('')}</nav>
  <main>${content.join('')}</main></body></html>`;
  await writeFile(join(dir, 'informe.html'), html);
}
