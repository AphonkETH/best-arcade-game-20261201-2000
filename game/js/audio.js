// Synthesized sound: every effect and the ambient music loop are built with
// the Web Audio API at run time. No audio files ship with the game.
export class SoundBank {
  constructor() {
    this.context = null;
    this.master = null;
    this.musicGain = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  // AudioContext may only start after a user gesture; call from the first
  // key or pointer event and it becomes a no-op afterwards.
  ensure() {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return;
    }
    const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContextClass) return;
    this.context = new AudioContextClass();
    this.master = this.context.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.context.destination);
    this.musicGain = this.context.createGain();
    this.musicGain.gain.value = 0.08;
    this.musicGain.connect(this.master);
    this.startMusic();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone({ frequency, endFrequency, duration, type = 'sine', volume = 0.2, delay = 0 }) {
    if (!this.context || this.muted) return;
    const start = this.context.currentTime + delay;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    if (endFrequency) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  noise({ duration, volume = 0.3, delay = 0, lowpass = 1200 }) {
    if (!this.context || this.muted) return;
    const start = this.context.currentTime + delay;
    const length = Math.max(1, Math.floor(this.context.sampleRate * duration));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(start);
  }

  shoot() {
    this.tone({ frequency: 880, endFrequency: 220, duration: 0.08, type: 'square', volume: 0.08 });
  }

  explosion(big = false) {
    this.noise({ duration: big ? 0.5 : 0.25, volume: big ? 0.4 : 0.22, lowpass: big ? 900 : 1600 });
    this.tone({ frequency: 160, endFrequency: 40, duration: big ? 0.45 : 0.25, type: 'sawtooth', volume: 0.16 });
  }

  pickup(combo) {
    const base = 660 + Math.min(combo, 8) * 60;
    this.tone({ frequency: base, duration: 0.07, volume: 0.12 });
    this.tone({ frequency: base * 1.5, duration: 0.09, volume: 0.1, delay: 0.05 });
  }

  graze() {
    this.tone({ frequency: 1400, duration: 0.04, type: 'triangle', volume: 0.06 });
  }

  hit() {
    this.noise({ duration: 0.35, volume: 0.35, lowpass: 700 });
    this.tone({ frequency: 220, endFrequency: 55, duration: 0.4, type: 'sawtooth', volume: 0.2 });
  }

  waveHorn() {
    this.tone({ frequency: 392, duration: 0.18, type: 'triangle', volume: 0.16 });
    this.tone({ frequency: 523, duration: 0.22, type: 'triangle', volume: 0.16, delay: 0.14 });
  }

  gameOver() {
    const notes = [392, 330, 262, 196];
    notes.forEach((frequency, i) => {
      this.tone({ frequency, duration: 0.32, type: 'triangle', volume: 0.18, delay: i * 0.22 });
    });
  }

  // A slow, quiet arpeggio loop: two chords alternating, one note at a time.
  startMusic() {
    if (this.musicTimer) return;
    const scale = [220, 261.63, 329.63, 392, 440, 523.25];
    this.musicTimer = window.setInterval(() => {
      if (!this.context || this.muted) return;
      const note = scale[this.musicStep % scale.length];
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = 'sine';
      osc.frequency.value = note / 2;
      gain.gain.setValueAtTime(0.0001, this.context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.5, this.context.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, this.context.currentTime + 0.9);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start();
      osc.stop(this.context.currentTime + 1);
      this.musicStep += 1;
    }, 320);
  }
}
