'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { CurriculumScope } from '@/data/types';
import { VENDOR_PROFILES } from '@/data/fruit-market-vendors';
import { FRUITS, VENDORS, type FruitId, type VendorId, type MarketState, type MarketFruit } from '@/data/fruit-market';
import { advanceMarket, chineseMoney, createMarket, discoverQuote, getLiveMarket, marketEvents, initialMarketState, negotiate, negotiationChoices, normalizeMarketSeed, parseMarketState, priceChoices, purchaseFruit, quantityChinese, quoteKey, recordLanguageAttempt, summarizeMarket } from '@/lib/fruit-market';
import { marketCheckoutAudio, marketPriceAudio, marketTextAudio } from '@/lib/fruit-market-audio';
import { marketQuestion, marketPrice, marketOrder, marketBargain, marketCheckout } from '@/lib/fruit-market-language';
import { useMarketVoice } from '@/lib/fruit-market-voice';
import { useMarketMusic } from '@/lib/fruit-market-music';
import { FruitIllustration, VendorPortrait } from './MarketArtwork';
import { marketCopy, type CopyKey, type HelpLanguage } from './market-copy';
import './market.css';

const MarketScene3D = dynamic(() => import('./MarketScene3D').then(mod => mod.MarketScene3D), { ssr: false });
type Phase = 'setup' | 'playing' | 'finished';
type Stage = 'ask' | 'quote' | 'trade' | 'order' | 'pay';
type Session = { version: 4; seed: number; state: MarketState; phase: Phase };
type Preferences = { help: HelpLanguage; pinyin: boolean; audio: boolean; music: boolean };
const defaultPreferences: Preferences = { help: 'zh', pinyin: false, audio: true, music: true };
const Language = createContext<HelpLanguage>('zh');
const subscribe = () => () => {};
const keyFor = (seed: number) => 'ming:fruit-market:v4:' + seed;
const emptySession = (seed: number): Session => ({ version: 4, seed, state: initialMarketState(seed), phase: 'setup' });
const money = (fen: number) => '¥ ' + (fen / 100).toFixed(fen % 100 ? 2 : 0);
function restoreSession(seed: number): Session {
  try {
    const saved = JSON.parse(localStorage.getItem(keyFor(seed)) ?? 'null');
    if (!saved || saved.version !== 4 || saved.seed !== seed || !['setup', 'playing', 'finished'].includes(saved.phase)) return emptySession(seed);
    const state = parseMarketState(saved.state);
    if (!state || state.seed !== seed || (saved.phase === 'finished' && !summarizeMarket(state).complete)) return emptySession(seed);
    return { version: 4, seed, state, phase: saved.phase };
  } catch { return emptySession(seed); }
}
function restorePreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem('ming:fruit-market:preferences') ?? 'null');
    return saved && ['zh', 'es', 'en'].includes(saved.help) && typeof saved.audio === 'boolean' && typeof saved.pinyin === 'boolean' ? { help: saved.help, audio: saved.audio, pinyin: saved.pinyin, music: typeof saved.music === 'boolean' ? saved.music : true } : defaultPreferences;
  } catch { return defaultPreferences; }
}
function Copy({ id }: { id: CopyKey }) {
  const help = useContext(Language);
  return <span className="fm-copy"><span lang="zh-CN">{marketCopy(id)}</span>{help !== 'zh' && <small lang={help}>{marketCopy(id, help)}</small>}</span>;
}
function FruitName({ fruit, pinyin = false }: { fruit: MarketFruit; pinyin?: boolean }) {
  const help = useContext(Language);
  return <span className="fm-fruit-name"><span lang="zh-CN">{fruit.hanzi}</span>{pinyin && <small>{fruit.pinyin}</small>}{help !== 'zh' && <small lang={help}>{help === 'es' ? fruit.name : fruit.en}</small>}</span>;
}
function SoundIcon({ muted = false }: { muted?: boolean }) {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m11 4-6 5H2v6h3l6 5V4Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/>{muted ? <path d="m16 9 6 6m0-6-6 6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/> : <path d="M15 8a6 6 0 0 1 0 8m3-12a11 11 0 0 1 0 16" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/>}</svg>;
}
function BasketIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m3 10 3 10h12l3-10H3Zm4 0 5-7 5 7M9 13l1 4m5-4-1 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}

export function FruitMarketGame({ scope }: { scope: CurriculumScope }) {
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  if (!hydrated) return <div className="fruit-market fm-loading" role="status">正在打开市场…</div>;
  const seed = normalizeMarketSeed(new URLSearchParams(window.location.search).get('reto') ?? 207);
  return <MarketSession scope={scope} initialSeed={seed}/>;
}

function MarketSession({ scope, initialSeed }: { scope: CurriculumScope; initialSeed: number }) {
  const [session, setSession] = useState(() => restoreSession(initialSeed));
  const [preferences, setPreferences] = useState(restorePreferences);
  const [vendorId, setVendorId] = useState<VendorId>('lin');
  const [fruitId, setFruitId] = useState<FruitId>(() => FRUITS.find(fruit => !session.state.purchases.some(p => p.fruitId === fruit.id))?.id ?? 'apple');
  const [stage, setStage] = useState<Stage>('ask');
  const [quotedTick, setQuotedTick] = useState(session.state.tick);
  const [countdown, setCountdown] = useState(45);
  const remainingMarketTime = useRef(45_000);
  const [feedback, setFeedback] = useState<{ id: CopyKey; error?: boolean } | null>(null);
  const [bargaining, setBargaining] = useState(false);
  const [offer, setOffer] = useState<number | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [round, setRound] = useState(String(initialSeed));
  const [codeError, setCodeError] = useState(false);
  const [resetPrompt, setResetPrompt] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const dialogueRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLElement>(null);
  const listTriggerRef = useRef<HTMLButtonElement>(null);
  const resetDialogRef = useRef<HTMLElement>(null);
  const helpDialogRef = useRef<HTMLElement>(null);
  const modalTriggerRef = useRef<HTMLElement | null>(null);
  const voice = useMarketVoice(preferences.audio);
  const music = useMarketMusic(preferences.music, voice.status === 'playing');
  const state = session.state;
  const market = useMemo(() => getLiveMarket({ ...initialMarketState(state.seed), tick: state.tick, purchases: state.purchases }), [state.seed, state.tick, state.purchases]);
  const quotedMarket = useMemo(() => createMarket(state.seed, quotedTick), [state.seed, quotedTick]);
  const events = useMemo(() => marketEvents({ ...initialMarketState(state.seed), tick: state.tick, purchases: state.purchases }), [state.seed, state.tick, state.purchases]);
  const recentEvent = events.findLast(event => event.kind === 'restock') ?? events.at(-1);
  const activity = useMemo(() => { const event = recentEvent; return event ? { id: state.tick, vendorId: event.vendorId, fruitId: event.fruitId, kind: event.kind } : undefined; }, [recentEvent, state.tick]);
  const stock = useMemo(() => Object.fromEntries(VENDORS.map(vendor => [vendor.id, Object.fromEntries(market.items.map(item => [item.fruitId, item.offers[vendor.id].stock]))])), [market]);
  const summary = summarizeMarket(state);
  const fruit = FRUITS.find(item => item.id === fruitId)!;
  const quote = state.quotes[quoteKey(vendorId, fruitId)];
  const bought = state.purchases.find(item => item.fruitId === fruitId);
  const effectiveStage = quote && (stage === 'ask' || stage === 'quote') ? 'trade' : stage;
  const advertised = quotedMarket.items.find(item => item.fruitId === fruitId)!.offers[vendorId].price;
  const liveOffer = market.items.find(item => item.fruitId === fruitId)!.offers[vendorId];
  const vendor = VENDORS.find(item => item.id === vendorId)!;
  const profile = VENDOR_PROFILES[vendorId];
  const currentPrice = quote?.price ?? advertised;
  const total = Math.round(currentPrice * fruit.quantity);
  const quantity = quantityChinese(fruit.quantity);
  const isPlaying = session.phase === 'playing';
  const help = preferences.help;
  const pinyin = preferences.pinyin;
  const speechPhrase = bought ? { hanzi: '谢谢！', pinyin: 'Xièxie!' }
    : effectiveStage === 'ask' ? profile.greeting
    : effectiveStage === 'order' ? marketOrder(fruit)
    : effectiveStage === 'pay' ? marketCheckout(total)
    : marketPrice(currentPrice);
  const speech = speechPhrase.hanzi;
  const speechSources = bought ? undefined : effectiveStage === 'ask' ? profile.greeting.audioSrc : effectiveStage === 'pay' ? marketCheckoutAudio(total) : effectiveStage === 'quote' || effectiveStage === 'trade' ? marketPriceAudio(currentPrice) : undefined;
  const speechReading = speechPhrase.pinyin;

  useEffect(() => {
    try { localStorage.setItem(keyFor(session.seed), JSON.stringify(session)); }
    catch { queueMicrotask(() => setStorageError(true)); }
  }, [session]);
  useEffect(() => {
    try { localStorage.setItem('ming:fruit-market:preferences', JSON.stringify(preferences)); } catch { /* Play remains available without storage. */ }
  }, [preferences]);
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [session.phase]);
  const skipNextAutoplay = useRef(false);
  const speechRef = useRef({ speak: voice.speak, speechSources });
  useEffect(() => { speechRef.current = { speak: voice.speak, speechSources }; });
  useEffect(() => {
    if (skipNextAutoplay.current) { skipNextAutoplay.current = false; return; }
    if (isPlaying && preferences.audio) speechRef.current.speak(speech, speechRef.current.speechSources);
  }, [speech, isPlaying, preferences.audio, vendorId]);
  useEffect(() => {
    dialogueRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [effectiveStage, fruitId, vendorId, bought]);
  useEffect(() => {
    if (!listOpen && !resetPrompt && !helpOpen) return;
    const before = modalTriggerRef.current ?? document.activeElement as HTMLElement | null;
    const panel = listOpen ? listRef.current : helpOpen ? helpDialogRef.current : resetDialogRef.current;
    panel?.querySelector<HTMLButtonElement>('button')?.focus();
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setListOpen(false); setResetPrompt(false); setHelpOpen(false); }
      if (event.key === 'Tab' && panel) {
        const elements = Array.from(panel.querySelectorAll<HTMLElement>('button, a, input, select, [tabindex="0"]'));
        const first = elements[0], last = elements.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('keydown', close); before?.focus({ preventScroll: true }); };
  }, [listOpen, resetPrompt, helpOpen]);
  useEffect(() => {
    if (!settingsOpen) return;
    const onEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setSettingsOpen(false); };
    document.addEventListener('keydown', onEscape);
    return () => document.removeEventListener('keydown', onEscape);
  }, [settingsOpen]);

  useEffect(() => {
    if (!isPlaying || listOpen || settingsOpen || resetPrompt || helpOpen) return;
    let previous = performance.now();
    const resetElapsed = () => { previous = performance.now(); };
    document.addEventListener('visibilitychange', resetElapsed);
    const interval = window.setInterval(() => {
      const now = performance.now();
      const elapsed = Math.min(now - previous, 1500);
      previous = now;
      if (document.visibilityState !== 'visible') return;
      remainingMarketTime.current -= elapsed;
      if (remainingMarketTime.current <= 0) {
        remainingMarketTime.current += 45_000;
        setSession(current => current.phase === 'playing' ? { ...current, state: advanceMarket(current.state) } : current);
      }
      setCountdown(Math.ceil(remainingMarketTime.current / 1000));
    }, 250);
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', resetElapsed); };
  }, [isPlaying, listOpen, settingsOpen, resetPrompt, helpOpen]);

  function select(nextVendor: VendorId, nextFruit: FruitId) {
    voice.stop();
    setVendorId(nextVendor); setFruitId(nextFruit); setQuotedTick(state.tick); setStage('ask'); setFeedback(null); setBargaining(false); setOffer(null);
    if (isPlaying) voice.speak(FRUITS.find(item => item.id === nextFruit)!.hanzi);
  }
  function change(next: MarketState) { setSession(current => ({ ...current, state: next })); }
  function start(seed: number) {
    skipNextAutoplay.current = true;
    music.start();
    remainingMarketTime.current = 45_000; setCountdown(45); setQuotedTick(0);
    voice.speak('欢迎来到明的水果市场。', [...(marketTextAudio('欢迎来到明的水果市场。') ?? []), VENDOR_PROFILES.lin.greeting.audioSrc]);
    const url = new URL(window.location.href); url.searchParams.set('reto', String(seed)); window.history.replaceState(null, '', url);
    setSession({ version: 4, seed, state: initialMarketState(seed), phase: 'playing' });
    setVendorId('lin'); setFruitId('apple'); setStage('ask'); setFeedback(null); setBargaining(false); setOffer(null); setResetPrompt(false);
  }
  function newRound() {
    const seed = session.seed === 9999 ? 1 : session.seed + 1;
    try { localStorage.setItem(keyFor(session.seed), JSON.stringify(emptySession(session.seed))); } catch { setStorageError(true); }
    const url = new URL(window.location.href); url.searchParams.set('reto', String(seed)); window.history.replaceState(null, '', url);
    setSession(emptySession(seed)); setRound(String(seed)); setResetPrompt(false); voice.stop(); music.stop();
  }
  function checkPhrase(correct: boolean) {
    change(recordLanguageAttempt(state, correct));
    if (!correct) { setFeedback({ id: effectiveStage === 'ask' ? 'wrongAsk' : 'wrongOrder', error: true }); return; }
    if (effectiveStage === 'ask') {
      setQuotedTick(state.tick);
      const question = marketQuestion(fruit);
      const price = createMarket(state.seed, state.tick).items.find(item => item.fruitId === fruitId)!.offers[vendorId].price;
      const questionAudio = marketTextAudio(question.hanzi, question.pinyin);
      const answerAudio = marketPriceAudio(price);
      if (questionAudio && answerAudio) {
        skipNextAutoplay.current = true;
        voice.speak(question.hanzi + marketPrice(price).hanzi, [...questionAudio, ...answerAudio]);
      }
    }
    setFeedback(null); setStage(effectiveStage === 'ask' ? 'quote' : 'pay');
  }
  function checkPrice(value: number) {
    const next = recordLanguageAttempt(state, value === advertised);
    if (value !== advertised) { change(next); setFeedback({ id: 'wrongPrice', error: true }); return; }
    change(discoverQuote(next, vendorId, fruitId, quotedTick)); setStage('trade'); setFeedback({ id: 'correctPrice' });
  }
  function bargain() {
    if (offer === null) return;
    const result = negotiate(state, vendorId, fruitId, offer);
    change(result.state); setFeedback({ id: result.outcome, error: result.outcome === 'rejected' || result.outcome === 'exhausted' }); setOffer(null);
    voice.speak(marketPrice(result.price).hanzi, marketPriceAudio(result.price));
  }
  function pay(value: number) {
    const next = recordLanguageAttempt(state, value === total);
    if (value !== total) { change(next); setFeedback({ id: 'wrongPay', error: true }); return; }
    const result = purchaseFruit(next, vendorId, fruitId); change(result.state);
    if (!result.ok) { setFeedback({ id: 'failed', error: true }); return; }
    setFeedback(null); setBargaining(false); setStage('ask'); voice.speak('谢谢！');
  }
  function finish() {
    if (!summary.complete) return;
    setSession(current => ({ ...current, phase: 'finished' })); music.stop(); voice.speak('谢谢！');
  }
  const stageNumber = effectiveStage === 'ask' ? 1 : effectiveStage === 'quote' || effectiveStage === 'trade' ? 2 : effectiveStage === 'order' ? 3 : 4;
  return <Language.Provider value={help}><main className={'fruit-market fm-' + session.phase} lang="zh-CN" data-help={help} data-market-tick={state.tick} onPointerDownCapture={() => { if (isPlaying && preferences.music) music.start(); }} onKeyDownCapture={event => { if (isPlaying && preferences.music && (event.key === "Enter" || event.key === " ")) music.start(); }}>
    <div className="fm-world" aria-label="3D 水果市场">
      <MarketScene3D stock={stock} activity={activity} helpLanguage={help} vendorId={isPlaying ? vendorId : null} fruitId={isPlaying ? fruitId : null} onSelection={select} onVendorSelect={id => select(id, fruitId)} onFruitSelect={id => select(vendorId, id)} active={!listOpen && !settingsOpen && !helpOpen && !resetPrompt} onReady={setSceneReady}/>
      <div className="fm-world-shade"/>
    </div>
    <header className="fm-topbar">
      <Link href={'/study/' + scope + '/games'} className="fm-back" aria-label={marketCopy('back', help)}>← <Copy id="back"/></Link>
      <Link href={'/study/' + scope} className="fm-brand" aria-label="Ming"><span>明</span><b>Míng<small>水果市场</small></b></Link>
      <div className="fm-tools"><button className="fm-icon-button fm-help-button" aria-label={marketCopy("guide",help)} aria-haspopup="dialog" onClick={event => { modalTriggerRef.current = event.currentTarget; setHelpOpen(true); voice.stop(); }}><span aria-hidden="true">?</span></button>
        <button className="fm-icon-button" onClick={() => { const enable = !preferences.audio && !preferences.music; if (enable && isPlaying) music.start(); setPreferences(p => ({ ...p, audio: enable, music: enable })); }} aria-label={marketCopy(preferences.audio || preferences.music ? 'soundOn' : 'soundOff', help)} aria-pressed={preferences.audio || preferences.music}><SoundIcon muted={!preferences.audio && !preferences.music}/></button>
        <div className="fm-settings-wrap"><button className={'fm-language-button' + (settingsOpen ? ' active' : '')} aria-expanded={settingsOpen} aria-controls="market-settings" onClick={() => setSettingsOpen(v => !v)}><span aria-hidden="true">文</span> 中文 / ES / EN</button>
        {settingsOpen && <section className="fm-settings" id="market-settings" aria-label={marketCopy('help', help)}>
          <div className="fm-panel-heading"><h2><Copy id="help"/></h2><button className="fm-close" aria-label={marketCopy('close', help)} onClick={() => setSettingsOpen(false)}>×</button></div>
          <div className="fm-language-options">{([['zh','中文'],['es','Español'],['en','English']] as const).map(([value,name]) => <button key={value} lang={value} data-language={value} aria-pressed={help === value} className={help === value ? 'selected' : ''} onClick={() => setPreferences(p => ({ ...p, help: value }))}>{name}<span>{help === value ? '✓' : ''}</span></button>)}</div>
          <label><Copy id="pinyin"/><input type="checkbox" checked={pinyin} onChange={e => setPreferences(p => ({ ...p, pinyin: e.target.checked }))}/></label>
          <label><Copy id="audio"/><input type="checkbox" checked={preferences.audio} onChange={e => setPreferences(p => ({ ...p, audio: e.target.checked }))}/></label>
          <label><Copy id="music"/><input type="checkbox" checked={preferences.music} onChange={e => { if (e.target.checked && isPlaying) music.start(); setPreferences(p => ({ ...p, music: e.target.checked })); }}/></label>
        </section>}</div>
      </div>
    </header>

    {session.phase === 'setup' && <>
      <section className="fm-intro">
        <p className="fm-eyebrow"><span className="fm-live-dot"/> 第七课 · 3D</p>
        <h1 ref={titleRef} tabIndex={-1}><Copy id="title"/></h1>
        <p className="fm-intro-subtitle"><Copy id="subtitle"/></p>
        <p className="fm-intro-description"><Copy id="mission"/><Copy id="intro"/><Copy id="supplyHint"/></p>
        <div className="fm-intro-pills"><span>¥100</span><span>9 水果</span><span>{VENDORS.length} 摊位</span></div>
        <form onSubmit={event => { event.preventDefault(); if (!/^\d{1,4}$/.test(round) || Number(round) < 1) { setCodeError(true); return; } start(Number(round)); }}>
          <button className="fm-button primary fm-start-button" type="submit"><Copy id="start"/><span aria-hidden="true">↗</span></button>
          <details className="fm-code"><summary><Copy id="code"/> <span>{round.padStart(4, '0')}</span></summary><label><Copy id="codeHint"/><input aria-label={marketCopy('code', help)} inputMode="numeric" maxLength={4} value={round} onChange={event => { setRound(event.target.value); setCodeError(false); }}/></label></details>
          {codeError && <p className="fm-feedback error" role="alert"><Copy id="codeError"/></p>}
        </form>
        <p className="fm-caption"><Copy id="onePlayer"/></p>
      </section>
      <div className="fm-scene-hint"><span className={sceneReady ? 'fm-ready-dot' : 'fm-live-dot'}/><Copy id="exploreIntro"/></div>
      <section className="fm-preview"><span className="fm-preview-label"><Copy id="list"/></span><div className="fm-fruit-rail">{FRUITS.map(item => <button key={item.id} data-preview-fruit={item.id} onClick={() => voice.speak(item.hanzi)} aria-label={item.hanzi}><FruitIllustration fruit={item.id}/><FruitName fruit={item}/></button>)}</div></section>
    </>}

    {isPlaying && <>
      <section className="fm-hud" aria-label="采购进度">
        <div className="fm-wallet"><span className="fm-coin" aria-hidden="true">¥</span><div><Copy id="available"/><strong data-testid="market-balance">{money(summary.remaining)}</strong></div></div>
        <button ref={listTriggerRef} className="fm-basket-button" onClick={event => { modalTriggerRef.current = event.currentTarget; setListOpen(true); }} aria-label={marketCopy('list', help)}><BasketIcon/><div><Copy id="basket"/><strong>{summary.completedCount}<small> / {FRUITS.length}</small></strong></div><span aria-hidden="true">↗</span></button>
        <div className="fm-progress" role="progressbar" aria-label="购物清单" aria-valuemin={0} aria-valuemax={FRUITS.length} aria-valuenow={summary.completedCount}><span style={{ width: (summary.completedCount / FRUITS.length * 100) + '%' }}/></div>
      </section>
      <div className="fm-place"><p className="fm-eyebrow">第七课 · {String(session.seed).padStart(4,'0')}</p><h1 ref={titleRef} tabIndex={-1}><Copy id="title"/></h1><p><Copy id="explore"/></p></div>
      <aside className="fm-market-life" aria-label={marketCopy("live",help)}><div><span className="fm-live-dot"/><Copy id="live"/><small><Copy id="nextChange"/> {countdown}秒</small></div>{events.length ? <p className="fm-market-event" aria-live="polite"><Copy id={recentEvent!.kind === "restock" ? "restock" : "npcPurchase"}/><span>{VENDORS.find(v=>v.id===recentEvent!.vendorId)?.hanzi} · {FRUITS.find(f=>f.id===recentEvent!.fruitId)?.hanzi} · {recentEvent!.quantity} 斤 <b>{recentEvent!.afterPrice > recentEvent!.beforePrice ? "↗" : recentEvent!.afterPrice < recentEvent!.beforePrice ? "↘" : "→"}</b></span></p> : <p><Copy id="abundant"/></p>}</aside>
      <nav className="fm-vendors" aria-label="选择摊位">{VENDORS.map(vendor => <button key={vendor.id} data-vendor={vendor.id} aria-pressed={vendorId === vendor.id} className={vendorId === vendor.id ? 'selected' : ''} onClick={() => select(vendor.id, fruitId)}><span className="fm-vendor-mini"><VendorPortrait vendor={vendor.id}/></span><span className="fm-vendor-details"><Copy id={vendor.id}/><small>{VENDOR_PROFILES[vendor.id].trait.zh}{help !== "zh" && <em lang={help}> · {VENDOR_PROFILES[vendor.id].trait[help]}</em>}</small></span><span className="fm-vendor-dot"/></button>)}</nav>
      <section ref={dialogueRef} className="fm-dialogue" aria-label="买水果" data-stage={bought ? 'purchased' : effectiveStage} data-quoted-tick={quote?.quotedTick ?? quotedTick}>
        <div className="fm-dialogue-heading"><div className="fm-avatar"><VendorPortrait vendor={vendorId}/></div><div><strong>{vendor.hanzi}{pinyin ? ' · ' + ({lin:'Lín',mei:'Méi',chen:'Chén',lan:'Lán'}[vendorId]) : ''}</strong><span><FruitName fruit={fruit}/> · {fruit.quantity} 斤</span></div><button className="fm-icon-button fm-fruit-voice" aria-label={marketCopy('listenFruit', help)} onClick={() => voice.speak(fruit.hanzi)}><FruitIllustration fruit={fruit.id}/></button></div>
        <div className="fm-vendor-intro" data-vendor-profile={vendorId}><div><span className={'fm-trait-pill fm-trait-' + vendorId}>{profile.trait.zh}{help !== 'zh' && <small lang={help}>{profile.trait[help]}</small>}</span><p>{profile.description.zh}{help !== 'zh' && <small lang={help}>{profile.description[help]}</small>}</p></div><div className="fm-specialties">{profile.specialties.map(id => { const item = FRUITS.find(f=>f.id===id)!; return <span key={id} title={item.hanzi} aria-label={item.hanzi + ' ' + market.items.find(i=>i.fruitId===id)!.offers[vendorId].stock + '斤'}><FruitIllustration fruit={id}/><small>{market.items.find(i=>i.fruitId===id)!.offers[vendorId].stock}斤</small></span>; })}</div></div>
        {bought ? <div className="fm-purchased"><span className="fm-success-icon">✓</span><h2><Copy id="purchased"/></h2><p>{bought.quantity} 斤 · {money(bought.total)}</p><button className="fm-button primary" onClick={() => summary.complete ? finish() : select(vendorId, FRUITS.find(item => !state.purchases.some(p => p.fruitId === item.id))!.id)}><Copy id={summary.complete ? 'finish' : 'next'}/><span>→</span></button></div> : <>
          <div className="fm-supply"><span><Copy id="stock"/> <b>{liveOffer.stock} 斤</b></span><span className="fm-stock-bars" aria-label={String(liveOffer.stock) + " 斤"}>{[1,2,3,4,5].map(n=><i key={n} className={liveOffer.stock >= fruit.quantity + n*1.5 ? "filled" : ""}/>)}</span></div>
          <div className="fm-step-track" aria-label={String(stageNumber) + ' / 4'}>{(['ask','understand','order','pay'] as const).map((id,i) => <span key={id} className={stageNumber >= i+1 ? 'active' : ''}><b>{i+1}</b><Copy id={id}/></span>)}</div>
          <div className="fm-speech" data-speaker={effectiveStage === 'order' ? 'student' : 'vendor'}><div><span className="fm-speaker-label"><Copy id={effectiveStage === 'order' ? 'studentModel' : 'vendorSpeech'}/></span><p lang="zh-CN">{speech}</p>{pinyin && <small className="fm-pinyin">{speechReading}</small>}{help !== 'zh' && effectiveStage === 'ask' && <small lang={help}>{profile.greeting[help]}</small>}{help !== 'zh' && effectiveStage === 'order' && <small lang={help}>{help === 'es' ? 'Quiero ' : 'I would like '}{fruit.quantity} 斤 {help === 'es' ? 'de ' + fruit.name.toLowerCase() : 'of ' + fruit.en.toLowerCase()}.</small>}</div><button className={'fm-icon-button' + (voice.status === 'playing' ? ' playing' : '')} aria-label={marketCopy('listen', help)} onClick={() => voice.speak(speech, speechSources)}><SoundIcon/></button></div>
          {(voice.status === 'blocked' || voice.status === 'error' || voice.status === 'unavailable') && <p className="fm-audio-status" role="status"><Copy id={voice.status === 'blocked' ? 'blockedAudio' : 'errorAudio'}/></p>}
          {effectiveStage === 'ask' && <>
            <p className="fm-instruction"><Copy id="askHint"/></p>
            <PhraseBuilder key={'ask:' + vendorId + ':' + fruitId} tokens={[{hanzi:fruit.hanzi,pinyin:fruit.pinyin},{hanzi:'多少钱',pinyin:'duōshao qián'},{hanzi:'一斤',pinyin:'yì jīn'}]} pinyin={pinyin} seed={state.seed + FRUITS.indexOf(fruit)} onCheck={checkPhrase} onSpeak={voice.speak} submit="ask"/>
          </>}
          {effectiveStage === 'quote' && <><p className="fm-instruction"><Copy id="priceHint"/></p><div className="fm-options">{priceChoices(advertised, state.seed + FRUITS.indexOf(fruit)).map(value => <button key={value} data-value={value} className="fm-option" onClick={() => checkPrice(value)}><strong>{money(value)}</strong><Copy id="perJin"/></button>)}</div></>}
          {effectiveStage === 'trade' && <>
            <p className="fm-price-held"><span aria-hidden="true">♧</span> <Copy id="reserved"/></p><div className="fm-price-row"><div><Copy id="agreed"/><strong>{money(currentPrice)}<small> / 斤</small></strong></div><div><span>{fruit.quantity} 斤</span><strong>{money(total)}</strong></div></div>
            <div className="fm-trade-actions"><button className="fm-button primary" onClick={() => { setStage('order'); setFeedback(null); setBargaining(false); }}><Copy id="order"/><span>→</span></button><button className="fm-button secondary" disabled={(quote?.attempts ?? 0) >= 2} onClick={() => { setBargaining(!bargaining); setFeedback(null); if (!bargaining) voice.speak('便宜点儿吧。'); }}><Copy id={(quote?.attempts ?? 0) >= 2 ? 'bargainEnd' : 'bargain'}/>{(quote?.attempts ?? 0) < 2 && <b>{2-(quote?.attempts ?? 0)}</b>}</button></div>
            {bargaining && (quote?.attempts ?? 0) < 2 && <div className="fm-negotiation"><p className="fm-instruction"><Copy id="bargainHint"/></p><div className="fm-options">{negotiationChoices(state,vendorId,fruitId).map(value => <button key={value} data-offer={value} aria-pressed={offer === value} className={'fm-option' + (offer === value ? ' selected' : '')} onClick={() => { setOffer(value); voice.speak(marketPrice(value).hanzi, marketPriceAudio(value)); }}><span>{chineseMoney(value).hanzi}</span>{pinyin && <small>{chineseMoney(value).pinyin}</small>}</button>)}</div>{offer !== null && <p className="fm-offer">{marketBargain(offer).hanzi}</p>}<button className="fm-button primary" disabled={offer === null} onClick={bargain}><Copy id="offer"/></button></div>}
            <button className="fm-compare-link" onClick={() => select(VENDORS[(VENDORS.findIndex(v => v.id === vendorId) + 1) % VENDORS.length].id, fruitId)}><span>⇄</span><Copy id="visit"/><span>→</span></button>
          </>}
          {effectiveStage === 'order' && <><p className="fm-instruction"><Copy id="orderHint"/> <b>{fruit.quantity} 斤</b></p><PhraseBuilder key={'order:' + vendorId + ':' + fruitId} tokens={[{hanzi:'我要',pinyin:'Wǒ yào'},{hanzi:quantity.hanzi,pinyin:quantity.pinyin},{hanzi:fruit.hanzi,pinyin:fruit.pinyin}]} pinyin={pinyin} seed={state.seed + FRUITS.indexOf(fruit) + 2} onCheck={checkPhrase} onSpeak={voice.speak} submit="confirm"/><button className="fm-text-button" onClick={() => { setStage('trade'); setFeedback(null); }}>← <Copy id="backOffer"/></button></>}
          {effectiveStage === 'pay' && <><p className="fm-instruction"><Copy id="checkout"/></p><p className="fm-calculation">{fruit.quantity} 斤 × {money(currentPrice)}</p><div className="fm-options">{priceChoices(total,state.seed+41).map(value => <button key={value} data-pay={value} className="fm-option" onClick={() => pay(value)}><Copy id="pay"/><strong>{money(value)}</strong></button>)}</div><button className="fm-text-button" onClick={() => { setStage('trade'); setFeedback(null); }}>← <Copy id="backOffer"/></button></>}
        </>}
        {feedback && <p className={'fm-feedback ' + (feedback.error ? 'error' : 'success')} role="status"><span className="fm-feedback-label"><Copy id="gameFeedback"/> · </span><Copy id={feedback.id}/></p>}
      </section>
      <nav className="fm-inventory" aria-label="水果">{FRUITS.map(item => { const done = state.purchases.some(p => p.fruitId === item.id); return <button key={item.id} data-fruit={item.id} aria-label={item.hanzi + (done ? ' ✓' : '')} aria-pressed={fruitId === item.id} className={(fruitId === item.id ? 'selected ' : '') + (done ? 'bought' : '')} onClick={() => select(vendorId,item.id)}><span className="fm-inventory-art"><FruitIllustration fruit={item.id}/>{done && <b>✓</b>}</span><FruitName fruit={item} pinyin={pinyin}/></button>; })}</nav>
      <button className="fm-reset-trigger" onClick={event => { modalTriggerRef.current = event.currentTarget; setResetPrompt(true); }}><Copy id="newRound"/></button>
    </>}

    {session.phase === 'finished' && <section className="fm-results">
      <div className="fm-results-copy"><div className="fm-result-emblem"><BasketIcon/><span>9 / 9</span></div><p className="fm-eyebrow">明 · {String(session.seed).padStart(4,'0')}</p><h1 ref={titleRef} tabIndex={-1}><Copy id="result"/></h1><p><Copy id="resultHint"/></p><div className="fm-result-stats"><div><Copy id="total"/><strong>{money(summary.spent)}</strong></div><div><Copy id="saved"/><strong>{money(summary.negotiationSavings)}</strong></div><div><Copy id="practice"/><strong>{state.language.correct}<small> / {state.language.attempts}</small></strong></div></div><div className="fm-best"><Copy id="best"/><b>{money(summary.optimal)}</b><Copy id="gap"/><b>{money(Math.max(0,summary.spent-summary.optimal))}</b></div><div className="fm-results-actions"><button className="fm-button primary" onClick={() => start(session.seed)}><Copy id="retry"/> ↗</button><button className="fm-button secondary" onClick={newRound}><Copy id="newRound"/></button></div></div>
      <article className="fm-receipt"><span className="fm-receipt-logo">明</span><h2><Copy id="receipt"/></h2><p className="fm-caption">第七课 · {String(session.seed).padStart(4,'0')}</p>{state.purchases.map(p => { const item=FRUITS.find(f=>f.id===p.fruitId)!;return <div className="fm-receipt-row" key={p.fruitId}><span><FruitName fruit={item}/><small>{p.quantity} 斤 × {money(p.unitPrice)} · {VENDORS.find(v => v.id === p.vendorId)?.hanzi}</small></span><strong>{money(p.total)}</strong></div>; })}<div className="fm-receipt-total"><Copy id="total"/><strong>{money(summary.spent)}</strong></div><p className="fm-caption"><Copy id="units"/></p></article>
    </section>}

    {listOpen && <div className="fm-modal-backdrop" onClick={e => { if (e.target === e.currentTarget) setListOpen(false); }}><aside ref={listRef} className="fm-notebook" role="dialog" aria-modal="true" aria-label={marketCopy('list',help)}><div className="fm-panel-heading"><div><p className="fm-eyebrow">明 · {summary.completedCount} / {FRUITS.length}</p><h2><Copy id="list"/></h2></div><button className="fm-close" onClick={() => setListOpen(false)} aria-label={marketCopy('close',help)}>×</button></div><p className="fm-caption"><Copy id="listHint"/></p><div className="fm-list-table"><div className="fm-list-table-header"><span><Copy id="compare"/></span>{VENDORS.map(v=><span key={v.id}>{v.hanzi}</span>)}</div>{FRUITS.map(item => {const purchase=state.purchases.find(p=>p.fruitId===item.id); return <div className={'fm-list-row' + (purchase?' done':'')} key={item.id}><button onClick={() => { select(vendorId,item.id);setListOpen(false); }}><span className="fm-list-art"><FruitIllustration fruit={item.id}/>{purchase && <b>✓</b>}</span><span><FruitName fruit={item} pinyin={pinyin}/><small>{item.quantity} 斤</small></span></button>{VENDORS.map(vendor => <span key={vendor.id}>{state.quotes[quoteKey(vendor.id,item.id)] ? money(state.quotes[quoteKey(vendor.id,item.id)]!.price) : <span aria-label={marketCopy('unknown',help)}>—</span>}</span>)}</div>;})}</div><p className="fm-caption"><Copy id="units"/></p><button className="fm-button primary" onClick={() => setListOpen(false)}><Copy id="continue"/> →</button></aside></div>}
    {helpOpen && <div className="fm-modal-backdrop" onClick={event => { if (event.target === event.currentTarget) setHelpOpen(false); }}><section ref={helpDialogRef} className="fm-guide" role="dialog" aria-modal="true" aria-label={marketCopy('guide',help)}><div className="fm-panel-heading"><div><p className="fm-eyebrow">明 · 水果市场</p><h2><Copy id="guide"/></h2></div><button className="fm-close" onClick={() => setHelpOpen(false)} aria-label={marketCopy('close',help)}>×</button></div><p className="fm-guide-goal"><BasketIcon/><Copy id="guideGoal"/></p><ol className="fm-guide-steps">{(['guideAsk','guideBargain','guidePay','guideLive','guideLanguage'] as const).map((id,index)=><li key={id}><span>{index+1}</span><Copy id={id}/></li>)}</ol><p className="fm-caption"><Copy id="units"/></p><p className="fm-guide-pause"><span className="fm-live-dot"/><Copy id="guidePause"/></p><button className="fm-button primary" onClick={() => setHelpOpen(false)}><Copy id="understood"/> →</button></section></div>}
    {resetPrompt && <div className="fm-modal-backdrop"><section ref={resetDialogRef} className="fm-reset-dialog" role="dialog" aria-modal="true" aria-label={marketCopy('newRound',help)}><h2><Copy id="newRound"/></h2><p><Copy id="resetHint"/></p><button className="fm-button primary" onClick={() => setResetPrompt(false)}><Copy id="continue"/></button><button className="fm-button secondary" onClick={newRound}><Copy id="newRound"/></button></section></div>}
    {storageError && <p className="fm-storage-status" role="status"><Copy id="storageError"/></p>}
  </main></Language.Provider>;
}

function PhraseBuilder({ tokens, pinyin, seed, onCheck, onSpeak, submit }: { tokens:{hanzi:string;pinyin:string}[]; pinyin:boolean; seed:number; onCheck:(correct:boolean)=>void; onSpeak:(text:string)=>void; submit:CopyKey }) {
  const [selected,setSelected] = useState<number[]>([]);
  const orders = [[2,0,1],[1,2,0],[2,1,0],[1,0,2],[0,2,1]];
  const order = orders[seed % orders.length];
  const help=useContext(Language);
  return <div className="fm-phrase-builder"><div className="fm-answer-slots" aria-label={marketCopy('answerSlots',help)}>{selected.length===0 ? <Copy id="tapWords"/> : selected.map((index,position)=><button key={index} className="fm-word chosen" onClick={()=>setSelected(current=>current.filter((_,i)=>i!==position))} aria-label={'移除 '+tokens[index].hanzi}><span>{tokens[index].hanzi}</span>{pinyin&&<small>{tokens[index].pinyin}</small>}</button>)}</div><div className="fm-word-bank" aria-label={marketCopy('wordBank',help)}>{order.map(index=><button key={index} data-word={tokens[index].hanzi} className="fm-word" disabled={selected.includes(index)} onClick={()=>{setSelected(current=>[...current,index]);onSpeak(tokens[index].hanzi);}}><span>{tokens[index].hanzi}</span>{pinyin&&<small>{tokens[index].pinyin}</small>}</button>)}</div><div className="fm-phrase-actions"><button className="fm-button primary" data-submit={submit} disabled={selected.length!==tokens.length} onClick={()=>onCheck(selected.every((v,i)=>v===i))}><Copy id={submit}/> →</button><button className="fm-text-button" disabled={!selected.length} onClick={()=>setSelected([])}><Copy id="reset"/></button></div></div>;
}
