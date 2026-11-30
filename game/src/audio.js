// Procedural WebAudio sound: no files, every noise is synthesised the moment it is needed.
// A single AudioContext is created lazily on the first gesture (browsers refuse earlier), and
// every call is guarded so a muted or unavailable context stays silent instead of throwing.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let noiseBuf = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = 0.32;
      master.connect(ctx.destination);
      const frames = Math.floor(ctx.sampleRate * 0.5);
      noiseBuf = ctx.createBuffer(1, frames, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function gate() {
    if (muted) return null;
    return ensure();
  }

  function tone(freq, dur, type, gain, slideTo) {
    const c = gate();
    if (!c) return;
    const osc = c.createOscillator();
    const amp = c.createGain();
    const now = c.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + dur);
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(amp).connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  function noise(dur, gain, filterFreq, q) {
    const c = gate();
    if (!c || !noiseBuf) return;
    const src = c.createBufferSource();
    const filter = c.createBiquadFilter();
    const amp = c.createGain();
    const now = c.currentTime;
    src.buffer = noiseBuf;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, filterFreq * 0.25), now + dur);
    filter.Q.value = q ?? 0.9;
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter).connect(amp).connect(master);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.32;
      return muted;
    },
    jab() {
      tone(150, 0.11, 'square', 0.16, 70);
      noise(0.09, 0.22, 1400, 1.2);
    },
    heavy() {
      tone(92, 0.3, 'sawtooth', 0.2, 40);
      noise(0.22, 0.34, 700, 0.8);
    },
    special() {
      tone(70, 0.55, 'sawtooth', 0.24, 34);
      noise(0.42, 0.32, 900, 0.6);
      tone(320, 0.3, 'triangle', 0.1, 120);
    },
    block() {
      tone(1180, 0.09, 'square', 0.08, 780);
      noise(0.06, 0.12, 3600, 2.4);
    },
    whiff() {
      noise(0.16, 0.13, 2100, 0.7);
    },
    jump() {
      tone(360, 0.16, 'triangle', 0.1, 620);
    },
    land() {
      noise(0.08, 0.1, 260, 1.4);
    },
    counter() {
      tone(880, 0.12, 'square', 0.12, 1320);
      tone(1320, 0.16, 'triangle', 0.09, 1760);
    },
    ko() {
      tone(320, 0.7, 'sawtooth', 0.2, 60);
      tone(160, 0.9, 'sine', 0.16, 45);
      noise(0.5, 0.25, 500, 0.5);
    },
    jingle() {
      const notes = [392, 523, 659, 784];
      notes.forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.24, 'triangle', 0.13), i * 105);
      });
    },
    timeUp() {
      [660, 520, 400].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.3, 'square', 0.1), i * 150);
      });
    },
  };
}
