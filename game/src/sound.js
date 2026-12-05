// Tiny sounds, made with the Web Audio oscillator: no sound files, no
// network. Each effect is a short sequence of notes.
export function createSound() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  }

  function note(frequency, start, length, type = 'sine', volume = 0.12) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, ctx.currentTime + start);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(ctx.currentTime + start);
    osc.stop(ctx.currentTime + start + length);
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    click() {
      note(660, 0, 0.06, 'triangle', 0.06);
    },
    fuse() {
      note(523.25, 0, 0.12);
      note(659.25, 0.08, 0.12);
      note(783.99, 0.16, 0.2);
    },
    fizzle() {
      note(160, 0, 0.18, 'sawtooth', 0.07);
      note(110, 0.1, 0.22, 'sawtooth', 0.07);
    },
    level() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => note(f, i * 0.09, 0.16));
    },
    over() {
      [392, 329.63, 261.63].forEach((f, i) => note(f, i * 0.14, 0.2, 'triangle', 0.1));
    },
    tick() {
      note(880, 0, 0.05, 'square', 0.04);
    },
  };
}
