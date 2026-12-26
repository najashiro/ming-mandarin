"""Finish fresh Míng World API takes locally, once, before publishing.

Run from repo root with a directory of the raw takes (npc/ and player/).
Uses soundfile, numpy and lameenc. Does not synthesize, change tempo, or
remove pauses between words. Keep raw recordings outside public/.
"""
import json
import sys
from pathlib import Path

import lameenc
import numpy as np
import soundfile as sf

OUT = Path("public/audio/world")
MANIFEST = Path("docs/world-audio.json")


def level(raw, dest):
    samples, rate = sf.read(raw, always_2d=True)
    signal = samples.mean(axis=1)
    block = rate // 100
    frames = signal[:len(signal) // block * block].reshape(-1, block)
    rms = np.sqrt(np.mean(frames**2, axis=1))
    audible = np.flatnonzero(rms > max(0.00035, rms.max() * 0.004))
    if not len(audible):
        raise ValueError(f"Silent clip: {raw.name}")
    # Leave enough air for quiet fricatives and a conversational beat.
    signal = signal[max(0, audible[0] - 10) * block:(audible[-1] + 24) * block]
    signal *= min(0.88 / np.max(np.abs(signal)), 10 ** (-22 / 20) / np.sqrt(np.mean(signal**2)))
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(112)
    encoder.set_in_sample_rate(rate)
    encoder.set_channels(1)
    encoder.set_quality(2)
    data = encoder.encode((signal * 32766).astype("<i2").tobytes()) + encoder.flush()
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)


if __name__ == "__main__":
    source = Path(sys.argv[1])
    if source.resolve() == OUT.resolve():
        raise ValueError("Choose a separate directory for the original takes")
    for clip in json.loads(MANIFEST.read_text())["clips"]:
        level(source / clip["file"], OUT / clip["file"])
