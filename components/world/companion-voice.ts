export type CallStatus = 'off' | 'permission' | 'waiting' | 'connecting' | 'connected' | 'unmute' | 'error';
export type CallState = { call: CallStatus; talking: boolean; hearing: boolean; detail: string };
export const initialCall: CallState = { call: 'off', talking: false, hearing: false, detail: '' };

export function proximity(distance: number) {
  return Math.min(1, Math.max(0, (10 - distance) / 8));
}

// Two peers, never a room microphone. The signaling pipe is established only
// after an accepted invitation; each participant must also tap to enable audio.
export function createVoice(
  caller: boolean,
  send: (data: object) => void,
  update: (state: Partial<CallState>) => void,
  distance: () => number,
  muted: () => boolean,
) {
  let stream: MediaStream | undefined;
  let pc: RTCPeerConnection | undefined;
  let output: HTMLAudioElement | undefined;
  let closed = false;
  let peerReady = false;
  let connected = false;
  let talking = false;
  let started = false;
  let timer = 0;
  let watchdog = 0;
  const waiting: RTCIceCandidateInit[] = [];

  function hold(down: boolean) {
    const track = stream?.getAudioTracks()[0];
    if (!track) return;
    const speak = down && connected && !closed && !document.hidden && distance() < 10;
    if (talking === speak) return;
    track.enabled = talking = speak;
    update({ talking });
    send({ type: 'talk', down: talking });
    clearTimeout(watchdog);
    if (speak) watchdog = window.setTimeout(() => hold(false), 30000);
  }
  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    clearTimeout(watchdog);
    stream?.getTracks().forEach((track) => {
      track.enabled = false;
      track.stop();
    });
    pc?.close();
    if (output) {
      output.pause();
      output.srcObject = null;
    }
  }
  function fail(detail = 'La red no permitió la conexión directa. Prueba el chat escrito.') {
    if (closed) return;
    close();
    update({ ...initialCall, call: 'error', detail });
    send({ type: 'unavailable' });
  }
  function refresh() {
    if (closed) return;
    const gain = proximity(distance());
    if (!gain || document.hidden) hold(false);
    if (output) {
      output.muted = !gain || muted() || document.hidden;
      output.volume = gain;
    }
  }
  function play() {
    if (!output || closed) return;
    refresh();
    void output
      .play()
      .then(() => {
        if (!closed && connected) update({ call: 'connected' });
      })
      .catch(() => {
        if (!closed) update({ call: 'unmute' });
      });
  }
  async function call() {
    if (!pc || !peerReady || started || closed) return;
    started = true;
    clearTimeout(timer);
    timer = window.setTimeout(() => fail(), 20000);
    update({ call: 'connecting' });
    if (!caller) return;
    try {
      await pc.setLocalDescription(await pc.createOffer());
      if (!closed) send({ type: 'offer', sdp: pc.localDescription?.sdp });
    } catch {
      fail();
    }
  }
  async function enable() {
    if (closed || stream || pc) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === 'undefined') {
      fail('Este navegador no admite llamadas. Prueba el chat escrito.');
      return;
    }
    update({ call: 'permission' });
    try {
      const source = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: false,
      });
      if (closed) {
        source.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = source;
      const track = source.getAudioTracks()[0];
      track.enabled = false;
      track.onended = () => fail('Se interrumpió el acceso al micrófono.');
      const rtc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] });
      pc = rtc;
      rtc.onicecandidate = ({ candidate }) => {
        if (!closed && candidate) send({ type: 'ice', ice: candidate.toJSON() });
      };
      rtc.ontrack = ({ track }) => {
        if (closed || track.kind !== 'audio') return;
        output ??= new Audio();
        output.srcObject = new MediaStream([track]);
        play();
      };
      rtc.onconnectionstatechange = () => {
        if (closed) return;
        connected = rtc.connectionState === 'connected';
        if (connected) {
          clearTimeout(timer);
          update({ call: output?.paused ? 'unmute' : 'connected' });
        } else if (rtc.connectionState === 'failed' || rtc.connectionState === 'disconnected') {
          fail();
        }
      };
      rtc.addTrack(track, source);
      update({ call: 'waiting' });
      timer = window.setTimeout(() => fail('La otra persona no activó su micrófono.'), 45000);
      send({ type: 'ready' });
      await call();
    } catch {
      fail('No pudimos activar tu micrófono. Puedes conversar por escrito.');
    }
  }
  async function receive(data: Record<string, unknown>) {
    if (closed) return;
    if (data.type === 'unavailable') {
      close();
      update({ ...initialCall, call: 'error', detail: 'Tu compañero no pudo conectar el micrófono.' });
      return;
    }
    if (data.type === 'ready') {
      peerReady = true;
      await call();
      return;
    }
    if (!pc || !started) return;
    try {
      if (data.type === 'talk') {
        update({ hearing: data.down === true });
      } else if (data.type === 'ice') {
        const ice = data.ice as RTCIceCandidateInit;
        if (typeof ice?.candidate !== 'string' || ice.candidate.length > 2048) return;
        if (pc.remoteDescription) await pc.addIceCandidate(ice);
        else if (waiting.length < 40) waiting.push(ice);
      } else if (
        data.type === (caller ? 'answer' : 'offer') &&
        typeof data.sdp === 'string' &&
        data.sdp.length < 24000 &&
        !pc.remoteDescription
      ) {
        await pc.setRemoteDescription({ type: caller ? 'answer' : 'offer', sdp: data.sdp });
        if (!caller) {
          await pc.setLocalDescription(await pc.createAnswer());
          if (!closed) send({ type: 'answer', sdp: pc.localDescription?.sdp });
        }
        for (const ice of waiting.splice(0)) await pc.addIceCandidate(ice);
      }
    } catch {
      fail();
    }
  }
  return { enable, receive, hold, refresh, close, play };
}
