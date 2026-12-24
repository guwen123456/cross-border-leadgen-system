(function (g) {
  const A = {
    ctx: null,
    unlocked: false,
    ensure() {
      if (!this.ctx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        this.ctx = new C();
      }
      if (this.ctx.state === "suspended") this.ctx.resume();
      this.unlocked = true;
      return this.ctx;
    },
    beep(freq, dur, type, gain, when) {
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime + (when || 0);
      const o = ctx.createOscillator();
      const a = ctx.createGain();
      o.type = type || "sine";
      o.frequency.setValueAtTime(freq, t);
      a.gain.setValueAtTime(0.0001, t);
      a.gain.exponentialRampToValueAtTime(gain || 0.08, t + 0.01);
      a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(a); a.connect(ctx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    },
    noise(dur, gain) {
      const ctx = this.ensure();
      if (!ctx) return;
      const n = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const src = ctx.createBufferSource();
      const a = ctx.createGain();
      src.buffer = buf;
      a.gain.value = gain || 0.05;
      src.connect(a); a.connect(ctx.destination);
      src.start();
    },
    sms() {
      this.beep(880, 0.08, "sine", 0.07);
      this.beep(1174, 0.12, "sine", 0.06, 0.09);
    },
    im() {
      this.beep(740, 0.07, "triangle", 0.06);
      this.beep(988, 0.1, "triangle", 0.05, 0.08);
    },
    knock() {
      this.noise(0.08, 0.12);
      this.beep(90, 0.12, "sine", 0.16);
      this.beep(70, 0.16, "sine", 0.1, 0.05);
    },
    knock3() {
      this.knock();
      setTimeout(() => this.knock(), 280);
      setTimeout(() => this.knock(), 560);
    },
    ring() {
      this.beep(440, 0.35, "sine", 0.07);
      this.beep(480, 0.35, "sine", 0.07);
      this.beep(440, 0.35, "sine", 0.07, 0.5);
      this.beep(480, 0.35, "sine", 0.07, 0.5);
    },
    hang() { this.beep(320, 0.18, "square", 0.04); },
    glitch() {
      this.noise(0.2, 0.08);
      this.beep(180, 0.1, "sawtooth", 0.04);
    },
    unlock() { this.beep(620, 0.08, "sine", 0.05); this.beep(880, 0.1, "sine", 0.04, 0.07); },
    fail() { this.beep(180, 0.16, "square", 0.05); },
    vibrate(p) {
      try { if (navigator.vibrate) navigator.vibrate(p || 40); } catch (e) {}
    },
    speak(text) {
      try {
        if (!window.speechSynthesis) return;
        const u = new SpeechSynthesisUtterance(text);
        u.lang = "zh-CN";
        u.rate = 0.92;
        u.pitch = 0.85;
        u.volume = 0.8;
        speechSynthesis.cancel();
        speechSynthesis.speak(u);
      } catch (e) {}
    }
  };
  g.PhoneAudio = A;
})(window);
