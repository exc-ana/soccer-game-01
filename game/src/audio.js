// audio.js — every sound is synthesized with WebAudio: no audio files, no network.
// A kick is a low thump, a whistle is a referee's blast, a goal is a crowd roar
// built from filtered noise that swells and fades like a stand erupting.

export function createSoundFX() {
  const sfx = {
    ctx: null,
    enabled: true,
    cheerUntil: 0,
  };

  sfx.ensure = function ensure() {
    if (!sfx.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        sfx.ctx = new AC();
      } catch (e) { sfx.ctx = null; }
    }
    if (sfx.ctx && sfx.ctx.state === 'suspended') sfx.ctx.resume();
    return sfx.ctx;
  };

  function tone(freq, dur, type, gain, slideTo) {
    const ctx = sfx.ctx;
    if (!ctx || !sfx.enabled) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  /** A kick: a short low thump, harder when the kick is harder. */
  sfx.kick = function kick(power = 1) {
    if (!sfx.ensure()) return;
    tone(150 + 60 * power, 0.09, 'sine', 0.35 * power, 55);
  };

  /** A pass: a soft tap, quieter than a shot. */
  sfx.pass = function pass() {
    if (!sfx.ensure()) return;
    tone(220, 0.06, 'triangle', 0.18, 140);
  };

  /** The referee's whistle: two short blasts for kickoff, one long one for full time. */
  sfx.whistle = function whistle(long = false) {
    if (!sfx.ensure()) return;
    const ctx = sfx.ctx;
    const blast = (t0, dur) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2350, ctx.currentTime + t0);
      osc.frequency.setValueAtTime(2450, ctx.currentTime + t0 + dur / 2);
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t0);
      g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + t0 + 0.02);
      g.gain.setValueAtTime(0.12, ctx.currentTime + t0 + dur - 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t0 + dur);
      osc.connect(g).connect(ctx.destination);
      osc.start(ctx.currentTime + t0);
      osc.stop(ctx.currentTime + t0 + dur + 0.02);
    };
    if (long) blast(0, 0.9);
    else { blast(0, 0.22); blast(0.3, 0.22); }
  };

  /** The crowd roar on a goal: filtered noise swelling up, then fading over 2.5 seconds. */
  sfx.cheer = function cheer() {
    if (!sfx.ensure()) return;
    const ctx = sfx.ctx;
    const dur = 2.6;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.25);
    g.gain.setValueAtTime(0.5, t + 1.1);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(g).connect(ctx.destination);
    src.start();
    sfx.cheerUntil = performance.now() + dur * 1000;
    // A bright whistle of delight layered over the roar.
    tone(880, 0.5, 'sine', 0.06, 1320);
  };

  sfx.isCheering = function isCheering() {
    return performance.now() < sfx.cheerUntil;
  };

  return sfx;
}
