import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons';

type Display = 'native' | 'safari' | 'ios' | 'android' | 'other' | 'fullscreen' | 'app';
type SafariDocument = Document & {
  webkitFullscreenElement?: Element;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => void;
};
type SafariElement = HTMLElement & { webkitRequestFullscreen?: () => void };

function displayMode(): Display {
  const doc = document as SafariDocument;
  const root = doc.documentElement as SafariElement;
  if (doc.fullscreenElement || doc.webkitFullscreenElement) return 'fullscreen';
  if (
    (navigator as Navigator & { standalone?: boolean }).standalone ||
    matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
  )
    return 'app';
  // Prefer actual support over browser names, including future iOS releases.
  if (
    (doc.fullscreenEnabled && typeof root.requestFullscreen === 'function') ||
    (doc.webkitFullscreenEnabled && root.webkitRequestFullscreen)
  )
    return 'native';
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) {
    return /Version\/.*Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) ? 'safari' : 'ios';
  }
  return /Android/.test(ua) ? 'android' : 'other';
}

function ScreenAction({ mode }: { mode: Display }) {
  const [failed, setFailed] = useState(false);
  const exit = mode === 'fullscreen';
  async function toggle() {
    // Request synchronously from the tap, never from the rotation handler.
    const doc = document as SafariDocument;
    const root = doc.documentElement as SafariElement;
    try {
      if (exit) await (doc.exitFullscreen ?? doc.webkitExitFullscreen)!.call(doc);
      else if (doc.fullscreenEnabled && root.requestFullscreen)
        await root.requestFullscreen({ navigationUI: 'hide' });
      else root.webkitRequestFullscreen!();
    } catch {
      setFailed(true);
    }
  }
  if (failed) return <span role="status">El navegador bloqueó el cambio. Prueba desde su menú.</span>;
  if (mode === 'native' || exit) {
    return (
      <button className="mw-screen-action" type="button" onClick={toggle}>
        <Icon name="expand" />
        {exit ? 'Salir de pantalla completa' : 'Activar pantalla completa'}
      </button>
    );
  }
  if (mode === 'safari' || mode === 'ios')
    return (
      <span>
        {mode === 'safari' ? 'En Safari, toca ' : 'Ábrelo en Safari, toca '}
        <span className="mw-menu-glyph" role="img" aria-label="el menú junto a la dirección">
          <Icon name="pageMenu" />
        </span>{' '}
        y elige
        <strong>Ocultar barra de herramientas</strong>
      </span>
    );
  if (mode === 'android')
    return (
      <span>Para jugar a pantalla completa, prueba abrir el enlace directamente en Chrome para Android.</span>
    );
  return (
    <span>
      Busca <b>Pantalla completa</b> en el menú del navegador, si está disponible.
    </span>
  );
}

export function ScreenGuide({ help = false, street = false }: { help?: boolean; street?: boolean }) {
  const [mode, setMode] = useState<Display | null>(null);
  const [visible, setVisible] = useState(false);
  const dismissed = useRef(false);
  useEffect(() => {
    const landscape = matchMedia('(orientation: landscape)');
    const mobile = navigator.maxTouchPoints > 0 || /iPhone|iPad|iPod|Android|Mobile/.test(navigator.userAgent);
    let wasLandscape = landscape.matches;
    // iOS may report screen dimensions in portrait order even after rotation.
    const safariBarsHidden = () => {
      const viewportHeight = window.visualViewport?.height ?? innerHeight;
      return Math.min(screen.width, screen.height) - viewportHeight <= 40;
    };
    let timer: number | undefined;
    const refresh = () => {
      const display = displayMode();
      setMode(display);
      if (help) return;
      const rotated = !wasLandscape && landscape.matches;
      wasLandscape = landscape.matches;
      if (!landscape.matches || display === 'app' || display === 'fullscreen') {
        clearTimeout(timer);
        setVisible(false);
      } else if (rotated && !dismissed.current && mobile) {
        // Wait for Safari's toolbar and the safe areas to settle.
        timer = window.setTimeout(() => {
          setVisible(display !== 'safari' || !safariBarsHidden());
        }, 350);
      } else if (display === 'safari' && safariBarsHidden()) {
        setVisible(false);
      }
    };
    const events = new AbortController();
    const options = { signal: events.signal };
    if (!help) {
      landscape.addEventListener('change', refresh, options);
      window.addEventListener('resize', refresh, options);
      window.visualViewport?.addEventListener('resize', refresh, options);
    }
    document.addEventListener('fullscreenchange', refresh, options);
    document.addEventListener('webkitfullscreenchange', refresh, options);
    refresh();
    return () => {
      clearTimeout(timer);
      events.abort();
    };
  }, [help]);

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => setVisible(false), 10000);
    return () => clearTimeout(timer);
  }, [visible]);

  if (!mode || mode === 'app') return null;
  if (help)
    return (
      <div className="mw-screen-help">
        <ScreenAction key={mode} mode={mode} />
      </div>
    );
  if (!street || !visible || mode === 'fullscreen') return null;
  return (
    <aside className="mw-screen-tip" lang="es" aria-label="Pantalla completa" aria-live="polite">
      <ScreenAction key={mode} mode={mode} />
      <button
        type="button"
        className="mw-screen-dismiss"
        aria-label="Cerrar aviso de pantalla completa"
        onClick={() => {
          dismissed.current = true;
          setVisible(false);
        }}
      >
        <Icon name="close" />
      </button>
    </aside>
  );
}
