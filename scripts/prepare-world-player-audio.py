"""Prepare Míng World's player clips locally from the existing Mandarin recordings.

No TTS, external requests, or changes to lesson audio. Run from the repo root with
praat-parselmouth 0.4.7, numpy 2.5.5, soundfile 0.14.0 and lameenc 1.9.0.
"""
import re
from pathlib import Path

import lameenc
import numpy as np
import parselmouth as pm
import soundfile as sf
from parselmouth.praat import call

WORLD = Path("components/world")
DEST = Path("public/audio/world/player")


def character_voice(clip, source, rate):
    # The alternate take of 我想买点儿草莓 already sits in the lower register.
    if clip == "buy":
        return source.copy()
    sound = pm.Sound(source, sampling_frequency=rate)
    pitch = sound.to_pitch(pitch_floor=85, pitch_ceiling=500)
    voiced = pitch.selected_array["frequency"]
    median = np.median(voiced[voiced > 0])
    if not np.isfinite(median):
        raise ValueError(f"No voiced samples in {clip}")
    # Shift formants and median, preserving the tonal contour and syllable timing.
    target = 134 + (median - 185) * 0.42
    voice = call(sound, "Change gender", 85, 500, 0.911, target, 1.0, 1.0)
    return voice.values[0].copy()


def encode(clip, path):
    samples, rate = sf.read(path, always_2d=True)
    voice = character_voice(clip, samples.mean(axis=1), rate)
    # Keep quiet initials and finals. Never trim pauses inside a sentence.
    frame = rate // 100
    frames = voice[:len(voice) // frame * frame].reshape(-1, frame)
    speech = np.flatnonzero(np.sqrt(np.mean(frames ** 2, axis=1)) > 0.0015)
    voice = voice[max(0, speech[0] - 9) * frame:(speech[-1] + 24) * frame]
    voice *= min(0.89 / np.abs(voice).max(), 10 ** (-21.8 / 20) / np.sqrt(np.mean(voice ** 2)))
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(96)
    encoder.set_in_sample_rate(rate)
    encoder.set_channels(1)
    encoder.set_quality(2)
    encoded = encoder.encode((voice * 32766).astype("<i2").tobytes()) + encoder.flush()
    (DEST / f"{clip}.mp3").write_bytes(encoded)


if __name__ == "__main__":
    lines = (WORLD / "lines.ts").read_text()
    sources = dict(re.findall(r'(\w+): \{ zh: .*?src: "(/audio/[^"]+\.mp3)"', lines))
    turns = (WORLD / "mission.ts").read_text().split("export function matchReply")[0]
    replies = sorted(set(re.findall(r"\['(\w+)', '", turns)))
    if not replies or not set(replies) <= sources.keys():
        raise ValueError("Check the line and mission formats before processing audio")
    DEST.mkdir(parents=True, exist_ok=True)
    for reply in replies:
        encode(reply, "public" + sources[reply])
    print(f"Prepared {len(replies)} player recordings in {DEST}")
