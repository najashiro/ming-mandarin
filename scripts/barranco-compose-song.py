"""Original 90 BPM practice rap arrangement. Requires numpy and FFmpeg.
Mixes verified API-generated vocal clips; never calls an audio provider.
"""
import hashlib
import json
import math
import os
from pathlib import Path
import subprocess
import wave
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
TMP = ROOT / 'tmp/barranco-song'
RATE = 44100
BPM = 90
BEAT = 60 / BPM
BAR = 4 * BEAT
BARS = 44
DURATION = BARS * BAR
FFMPEG = os.environ.get('FFMPEG_PATH', 'ffmpeg')
DATA = json.loads((ROOT / 'data/rehearsals/barranco-oral.json').read_text())
MANIFEST = json.loads((ROOT / 'data/rehearsals/barranco-oral-audio.json').read_text())
N = round(DURATION * RATE)
RNG = np.random.default_rng(61212)
bed = np.zeros((N, 2), dtype=np.float32)
voice = np.zeros((N, 2), dtype=np.float32)
duck = np.full(N, .72, dtype=np.float32)

def freq(midi):
    return 440 * 2 ** ((midi - 69) / 12)

def place(track, samples, when, gain=1., pan=0.):
    start = round(when * RATE)
    end = min(N, start + len(samples))
    if start < 0 or end <= start:
        return
    s = samples[:end-start] * gain
    track[start:end, 0] += s * math.sqrt((1-pan)/2)
    track[start:end, 1] += s * math.sqrt((1+pan)/2)

def pluck(midi, seconds=.65, decay=.32):
    t = np.arange(round(seconds*RATE), dtype=np.float32) / RATE
    f = freq(midi)
    s = np.sin(2*np.pi*f*t) + .23*np.sin(2*np.pi*2*f*t) + .09*np.sin(2*np.pi*3*f*t)
    return (s * (1-np.exp(-t/.006)) * np.exp(-t/decay)).astype(np.float32)

def bass(midi):
    t = np.arange(round(.45*RATE), dtype=np.float32)/RATE
    s = np.sin(2*np.pi*freq(midi)*t) + .11*np.sin(2*np.pi*2*freq(midi)*t)
    return (s * (1-np.exp(-t/.008)) * np.exp(-t/.20)).astype(np.float32)

def kick():
    t = np.arange(round(.25*RATE), dtype=np.float32)/RATE
    phase = 2*np.pi*(48*t + 65*.025*(1-np.exp(-t/.025)))
    return (np.sin(phase)*np.exp(-t/.070)*(1-np.exp(-t/.001))).astype(np.float32)

def snare():
    t = np.arange(round(.16*RATE), dtype=np.float32)/RATE
    noise = RNG.normal(0,.55,len(t)).astype(np.float32)
    return (noise*np.exp(-t/.028) + .42*np.sin(2*np.pi*180*t)*np.exp(-t/.035)) * (1-np.exp(-t/.0008))

def shaker():
    t = np.arange(round(.055*RATE), dtype=np.float32)/RATE
    noise = RNG.normal(0,.45,len(t)).astype(np.float32)
    noise = np.diff(noise,prepend=noise[0])
    return noise*np.exp(-t/.012)*(1-np.exp(-t/.0005))

def clave():
    t = np.arange(round(.07*RATE), dtype=np.float32)/RATE
    return (np.sin(2*np.pi*1800*t)+.4*np.sin(2*np.pi*2350*t))*np.exp(-t/.009)

chords = [([60,64,67,71],36), ([57,60,64,67],33), ([62,65,69,72],38), ([59,62,65,67],31)]
instrumental_bars = {0,1,14,15,28,29,42,43}
for bar in range(BARS):
    notes, root = chords[bar % 4]
    if bar == BARS-1:
        notes, root = chords[0]
    start = bar*BAR
    intro_scale = .55 if bar == 0 else 1.
    for beat in [0,1.5,2.5,3.5]:
        for j,note in enumerate(notes):
            place(bed, pluck(note), start+beat*BEAT+j*.012, .043*intro_scale, -.38 if beat in [0,2.5] else .38)
    for beat in [0,2,3.5]:
        place(bed,bass(root),start+beat*BEAT,.17*intro_scale)
    if bar > 0 and bar < BARS-1:
        for beat in [0,2,2.75]:
            place(bed,kick(),start+beat*BEAT,.20)
        for beat in [1,3]:
            place(bed,snare(),start+beat*BEAT,.09,.06)
        for k in range(8):
            place(bed,shaker(),start+(k*.5+(.035 if k%2 else 0))*BEAT,.042 if k%2 else .031, .42 if k%2 else -.42)
        for beat in ([0,1.5,3] if bar%2==0 else [1,2]):
            place(bed,clave(),start+beat*BEAT,.028,-.2)
    if bar in instrumental_bars:
        melody = [(0,64),(.75,67),(1.5,69),(2.5,67)] if bar%2==0 else [(0,62),(1,64),(2,60)]
        for beat,note in melody:
            place(bed,pluck(note+12,.9,.40),start+beat*BEAT,.07,.1)

vocal_evidence = []
for index, turn in enumerate(DATA['turns']):
    path = TMP / f'vocal-{index+1:02d}.mp3'
    raw = subprocess.check_output([FFMPEG,'-v','error','-i',str(path),'-f','f32le','-ar',str(RATE),'-ac','1','pipe:1'])
    pcm = np.frombuffer(raw,dtype='<f4').copy()
    # Trim silence only, never words. Retain 80ms margins around audible content.
    active = np.flatnonzero(np.abs(pcm) > .003)
    assert len(active), f'No vocal signal: {path}'
    a=max(0,int(active[0]) - round(.08*RATE)); b=min(len(pcm),int(active[-1])+round(.10*RATE))
    pcm=pcm[a:b]
    seconds=len(pcm)/RATE
    assert seconds < 5.05, f'Vocal exceeds its two-bar slot: {turn["id"]} {seconds}'
    rms=float(np.sqrt(np.mean(pcm*pcm)))
    gain=min(.14/max(rms,.001), .78/max(float(np.max(np.abs(pcm))),.001))
    entries=[]
    for start_bar in [2,16,30]:
        when=(start_bar+2*index)*BAR + .14
        place(voice,pcm,when,gain)
        # Light stereo reflection, kept low to preserve consonants and tones.
        place(voice,pcm,when+.075,gain*.045,-.55)
        place(voice,pcm,when+.105,gain*.035,.55)
        left=round((when-.08)*RATE); right=min(N,round((when+seconds+.22)*RATE))
        duck[left:right] = .34
        entries.append(round(when,3))
    vocal_evidence.append({'index':index+1,'sourceId':turn['id'],'hanzi':turn['hanzi'],'sourceFile':path.name,'sourceSha256':hashlib.sha256(path.read_bytes()).hexdigest(),'trimmedDurationSeconds':round(seconds,4),'gain':round(gain,4),'startsSeconds':entries})

# Smooth short duck transitions without changing the vocal track.
window=np.ones(round(.04*RATE),dtype=np.float32)/round(.04*RATE)
duck=np.convolve(duck,window,mode='same').astype(np.float32)
mix=voice+bed*duck[:,None]
fade_in=np.minimum(1,np.arange(N)/(RATE*.45)).astype(np.float32)
fade_out=np.minimum(1,np.arange(N-1,-1,-1)/(RATE*2.6)).astype(np.float32)
mix *= (fade_in*fade_out)[:,None]
peak=float(np.max(np.abs(mix)))
if peak>.91: mix*=.91/peak
TMP.mkdir(parents=True,exist_ok=True)
wav_path=TMP/'barranco-rap-master.wav'
with wave.open(str(wav_path),'wb') as wav:
    wav.setnchannels(2); wav.setsampwidth(2); wav.setframerate(RATE)
    wav.writeframes((np.clip(mix,-1,1)*32767).astype('<i2').tobytes())
mp3=TMP/'barranco-rap.mp3'
subprocess.run([FFMPEG,'-v','error','-i',str(wav_path),'-af','loudnorm=I=-16:TP=-1.5:LRA=8','-ar',str(RATE),'-c:a','libmp3lame','-b:a','128k','-map_metadata','-1','-y',str(mp3)],check=True)
blob=mp3.read_bytes(); digest=hashlib.sha256(blob).hexdigest()
public=ROOT/'public/audio/barranco-oral'/f'{digest}.mp3'; public.write_bytes(blob)
media_path=ROOT/'data/rehearsals/barranco-practice-media.json'
media=json.loads(media_path.read_text())
media['song']={'src':f'/audio/barranco-oral/{digest}.mp3','title':'Barranco · Rap para memorizar','durationSeconds':round(DURATION,3),'sha256':digest,'textFingerprint':MANIFEST['textFingerprint'],'bpm':BPM,'rounds':3,'sourceSentenceIds':[t['id'] for t in DATA['turns']],'kind':'original_soft_rap','origin':'API-generated rhythmic vocals with an original locally synthesized musical arrangement'}
media_path.write_text(json.dumps(media,ensure_ascii=False,indent=2)+'\n')
plan_path=ROOT/'data/rehearsals/barranco-song-plan.json'
plan=json.loads(plan_path.read_text()); plan.update({'title':media['song']['title'],'status':'generated','durationSeconds':round(DURATION,3),'style':'Original warm Latin chill-hop spoken rap, 90 BPM, soft keys, plucked chords, round bass, light drums and clave. Clear Mandarin vocals and Spanish place names. Three ordered rounds of the exact six sentences.'})
plan_path.write_text(json.dumps(plan,ensure_ascii=False,indent=2)+'\n')
evidence={'method':'Six API-generated rhythmic vocal clips repeated in their original sentence order in three passes. Original synthesized 90 BPM instrumental arrangement; no third-party music samples. Song uses melodic accompaniment and rhythmic rap vocals, not a replacement for the spoken tone exercises.','sampleRate':RATE,'durationSeconds':DURATION,'bpm':BPM,'barCount':BARS,'song':media['song'],'vocals':vocal_evidence,'preEncodingPeak':float(np.max(np.abs(mix)))}
(ROOT/'docs/barranco-song-verification.json').write_text(json.dumps(evidence,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'src':media['song']['src'],'seconds':DURATION,'bytes':len(blob),'bpm':BPM,'rounds':3}))
