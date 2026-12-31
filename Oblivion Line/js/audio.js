// All sound is synthesised live: footfalls, traps, the laser's hum, the air of each world, and the things that call out in it.
export const SOUND = {};   // each later world's own voice: {call: Hz, root: Hz, air: [low band, level, high band, level], floor: step sound}
export class Sound {
  constructor() { this.on = true; this.vol = .85; }
  start() { if (this.c) { this.c.resume?.(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; try { const c = this.c = new AC(); this.out = c.createGain(); this.out.gain.value = this.on ? this.vol : 0; const k = c.createDynamicsCompressor(); k.threshold.value = -15; k.ratio.value = 5; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.lp.Q.value = .4; this.out.connect(this.lp).connect(k).connect(c.destination);
      const n = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = (b + .03 * w) / 1.03; d[i] = w * .35 + b * 4; } this.nb = n;
      const conv = (sec, pow, g) => { const v = c.createConvolver(), ir = c.createBuffer(2, c.sampleRate * sec, c.sampleRate); for (let q = 0; q < 2; q++) { const e = ir.getChannelData(q); let l = 0; for (let i = 0; i < e.length; i++) { const x = i / e.length; l += ((Math.random() * 2 - 1) - l) * (1 - x * .85); e[i] = l * Math.pow(1 - x, pow); } } v.buffer = ir; const rg = c.createGain(); rg.gain.value = g; v.connect(rg).connect(this.out); return v; }; this.rev = conv(2.2, 3, .26); this.hall = conv(6, 2.2, .55);
      const loop = (f, q, type = 'bandpass', to = this.out) => { const s = c.createBufferSource(); s.buffer = n; s.loop = true; const F = c.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(F).connect(g).connect(to); s.start(0, Math.random() * 3); return { F, g }; }; this.a1 = loop(400, .6); this.a2 = loop(2400, .8); this.wind = loop(700, .5); this.w1 = loop(1900, 9, 'bandpass', this.hall); this.w2 = loop(2900, 11, 'bandpass', this.hall);
      this.hum = c.createGain(); this.hum.gain.value = 0; this.hf = c.createBiquadFilter(); this.hf.type = 'lowpass'; this.hf.frequency.value = 200; this.hf.Q.value = 5; for (const [f, t] of [[55, 'sawtooth'], [55.7, 'sawtooth'], [110.6, 'square'], [27.5, 'sine']]) { const o = c.createOscillator(); o.type = t; o.frequency.value = f; o.connect(this.hf); o.start(); } this.hf.connect(this.hum).connect(this.out);
      // the drone: a root, a fifth, and a semitone that should not be there
      this.drone = c.createGain(); this.drone.gain.value = 0; this.df = c.createBiquadFilter(); this.df.type = 'lowpass'; this.df.frequency.value = 260; this.df.Q.value = 1.5; this.df.connect(this.drone); this.drone.connect(this.out); this.drone.connect(this.hall); this.dos = [1, 1.004, 1.4983, 2.119, 2.996].map((r, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = i < 3 ? 'sawtooth' : 'triangle'; g.gain.value = [.34, .30, .20, .10, .09][i]; o.connect(g).connect(this.df); o.start(); return [o, r]; });
      this.next = c.currentTime + .1; this.step_ = 0; if (this.b) this.world(this.b); } catch (e) { this.c = null; } }
  set(on) { this.on = on; if (this.c) this.out.gain.setTargetAtTime(on ? this.vol : 0, this.c.currentTime, .05); }
  bus(pan, wet) { const c = this.c, g = c.createGain(); let o = g; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); o = p; } o.connect(this.out); if (wet) o.connect(wet === 2 ? this.hall : this.rev); return g; }
  tone(f0, f1, d, g, type = 'sine', wet = 0, when = 0, atk = .006, pan = 0) { const c = this.c; if (!c || g < .002) return; const t = c.currentTime + when, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + d); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + atk); a.gain.exponentialRampToValueAtTime(.0006, t + d); o.connect(a).connect(this.bus(pan, wet)); o.start(t); o.stop(t + d + .05); }
  hiss(f0, f1, d, g, q = 1, wet = 0, atk = .01, pan = 0, when = 0) { const c = this.c; if (!c || g < .002) return; const t = c.currentTime + when, s = c.createBufferSource(), F = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.nb; F.type = 'bandpass'; F.Q.value = q; F.frequency.setValueAtTime(f0, t); F.frequency.exponentialRampToValueAtTime(f1, t + d); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + atk); a.gain.exponentialRampToValueAtTime(.0006, t + d); s.connect(F).connect(a).connect(this.bus(pan, wet)); s.start(t, Math.random() * 2); s.stop(t + d + .05); }
  slide() {
    this.hiss(2450,240,.53,.36,1.15,1,.025);
    this.hiss(370,85,.44,.42,1,0,.046);
  }
  shoal(v,p) {
    this.hiss(410,2150,.88,.38*v,.92,2,.24,p);
    this.tone(360,92,.55,.27*v,'triangle',1,0,.12,p);
  }
  swimKick(v,p) {
    this.hiss(1700,215,.47,.29*v,1.1,2,.03,p);
    this.tone(154,61,.22,.14*v,'sine',1,0,.012,p);
  }
  bikeStart(v,p) {
    this.tone(45,235,1.2,.21*v,'sawtooth',1,0,.09,p);
    this.hiss(220,2100,.74,.28*v,1.8,1,.07,p);
  }
  motor(v,p) {
    this.tone(94,112,.51,.078*v,'triangle',0,0,.077,p);
    this.hiss(370,490,.51,.095*v,4,0,.097,p);
  }
  boneLeap(v,p){
    this.hiss(3350,135,.46,.52*v,1.1,1,.005,p);
    this.tone(145,44,.40,.51*v,'triangle',1,0,.009,p);
    for(let i=0;i<4;i++)this.hiss(810+i*390,300,.084,.37*v,4.1,1,.002,p,i*.042);
  }
  wakeRush(v,p) {
    this.hiss(180,1450,.88,.78*v,.74,2,.22,p);
    this.tone(96,43,.76,.68*v,'triangle',2,0,.13,p);
    for(let i=0;i<4;i++)this.hiss(1900,260,.27,.29*v,1.5,1,.025,p,.09*i);
  }
  roadDodge(v,p) {
    this.tone(590,95,.29,.36*v,'triangle',1,0,.009,p);
    this.hiss(3600,170,.5,.62*v,1.14,1,.05,p);
  }
  vineGrip(v,p) {
    this.hiss(3200,470,.46,.56*v,1.2,1,.025,p);
    this.tone(188,62,.28,.48*v,'triangle',1,0,.013,p);
  }
  vineRelease(v,p) {
    this.hiss(530,3400,.32,.47*v,1.4,1,.055,p);
  }
  thornShot(v,p) {
    this.hiss(5100,870,.41,.75*v,1.33,1,.012,p);
    this.tone(1440,265,.39,.26*v,'sine',1,0,.01,p);
  }
  vineWake(v,p) {
    this.hiss(410,2380,.71,.72*v,1.3,1,.19,p);
    for(let i=0;i<3;i++)this.tone(116+i*19,62,.22,.32*v,'triangle',1,i*.12,.022,p);
  }
  vineStrike(v,p) {
    this.hiss(920,5100,.24,.73*v,2,1,.015,p);
    this.tone(1180,385,.20,.21*v,'sine',1,0,.009,p);
  }
  vineBite(v,p) {
    this.hiss(4200,66,.22,.93*v,.91,1,.004,p);
    this.tone(174,34,.29,.85*v,'triangle',1,0,.003,p);
    this.hiss(710,155,.29,.47*v,1.6,1,.06,p,.045);
  }
  routeAlarm(v,p) {
    this.hiss(460,1950,.46,.54*v,1.4,1,.18,p);
    for(const delay of [0,.14])this.tone(540,185,.18,.22*v,'triangle',1,delay,.012,p);
  }
  routeShot(v,p) {
    this.hiss(4600,210,.34,.74*v,1.6,1,.005,p);
    this.tone(158,40,.19,.31*v,'triangle',1,0,.005,p);
  }
  routeHint(v,p) {
    this.tone(940,1480,.46,.12*v,'sine',1,0,.07,p);
    this.hiss(850,3300,.52,.27*v,2,1,.21,p);
  }
  routeWind(v,p) {
    this.hiss(260,2100,.23,.62*v,1,1,.15,p);
    this.tone(60,175,.21,.42*v,'triangle',1,0,.12,p);
  }
  routeFire(v,p) {
    this.hiss(450,3800,.68,.68*v,1,2,.065,p);
    this.tone(96,33,.56,.63*v,'sine',1,0,.012,p);
    this.tone(310,1220,.74,.105*v,'sine',2,0,.18,p);
  }
  // ---- the body
  jump(r) { this.hiss(420, 1300, .22, .28 + .10 * r, .8, 0, .05); this.tone(150, 95, .10, .22); }
  climb() { this.hiss(900, 380, .20, .45, .7, 1, .01); this.tone(120, 70, .14, .50); this.hiss(2600, 1800, .10, .12, 3, 1); }
  winded() { for (let i = 0; i < 3; i++) this.hiss(650, 420, .42, .26, 1.4, 0, .16, 0, i * .72); }
  surface(b, k, v, j) { if (SOUND[b]?.floor?.(this, k, v, j)); else if (/log|raft|boat|float|planks|trunk/.test(k) || (b === 'ocean' && k === 'ground')) { this.tone(185 * j, 92, .10, .34 * v, 'triangle', 1); this.hiss(1100, 420, .06, .16 * v); } else if (/croc|whale|lily/.test(k)) { this.tone(105 * j, 60, .12, .34 * v); this.hiss(900, 260, .16, .15 * v, .8); } else if (b === 'jungle' && k === 'ground') { this.hiss(720 * j, 300, .12, .30 * v, .7); this.tone(92 * j, 48, .09, .30 * v); } else if (b === 'desert' && /ground/.test(k)) this.hiss(950 * j, 420, .15, .34 * v, .5); else { this.tone(260 * j, 130, .07, .20 * v, 'triangle', 1); this.hiss(1900 * j, 800, .05, .16 * v, .9, 1); this.tone(74, 44, .10, .30 * v); } }
  step(b, k, r) { const j = .88 + Math.random() * .24; this.surface(b, k, 1.35 + .75 * r, j); this.hiss(4200 * j, 3000, .05, .035 + .04 * r, 4); }
  land(b, k, h) { const v = Math.min(2.6, .8 + h * .20); this.surface(b, k, v, .85); this.tone(82, 36, .17, .42 * v); this.hiss(3800, 2600, .07, .05 * v, 3); if (/raft|log|croc|lily|whale|float|boat/.test(k)) this.hiss(1000, 240, .34, .22 * v, .8); }
  whoosh(k = 1) { this.hiss(260, 1300, .16, .30 * k, .7, 0, .05); }
  // ---- traps; v is loudness by distance, p is left-right
  blade(v, p) { this.hiss(180, 900, .42, 1.3 * v, .8, 1, .17, p); this.hiss(1400, 3200, .30, .22 * v, 5, 1, .14, p); }
  windup(v, p) { this.tone(46, 74, .75, .38 * v, 'sawtooth', 1, 0, .5, p); this.hiss(160, 420, .7, .35 * v, .7, 1, .5, p); }
  slam(v, p) { this.tone(105, 22, .85, 1.1 * v, 'sine', 2, 0, .003, p); this.hiss(1700, 90, .55, .9 * v, .5, 2, .002, p); this.tone(48, 30, 1.4, .5 * v, 'triangle', 2); }
  draw(v, p) { this.tone(210, 390, .90, .17 * v, 'sawtooth', 2, 0, .6, p); this.hiss(700, 2400, .9, .26 * v, 6, 1, .6, p); }
  loose(v, p) { this.tone(180, 48, .30, .75 * v, 'triangle', 2); this.hiss(4200, 500, .38, .60 * v, .7, 1, .01, -p); this.hiss(900, 120, .5, .5 * v, .6, 2, .004, -p, .34); }
  rumble(v) { this.tone(38, 52, 1.5, .55 * v, 'sawtooth', 1, 0, .9); this.hiss(110, 240, 1.4, .55 * v, .6, 1, .9); }
  burst(v, p) { this.hiss(240, 1500, .5, .8 * v, .5, 1, .02, p); this.tone(70, 150, .7, .35 * v, 'sawtooth', 2, 0, .08, p); this.tone(480, 170, 1.0, .10 * v, 'sawtooth', 2, .1, .1, p); }
  jet(v, p) { this.hiss(500, 2600, .7, .26 * v, .6, 1, .02, p); this.tone(90, 60, .3, .22 * v, 'sine', 0, 0, .01, p); }
  thud(v, p) { this.tone(95, 34, .35, .85 * v, 'sine', 1, 0, .003, p); this.hiss(700, 160, .22, .5 * v, .6, 1, .004, p); }
  crack(v, p) { for (let i = 0; i < 4; i++) this.hiss(2600 - i * 400, 900, .05, .20 * v, 2, 1, .002, p, i * .055 + Math.random() * .03); this.tone(130, 60, .18, .3 * v); }
  bolt(v, p) { this.hiss(5200, 300, .28, .75 * v, .4, 2, .001, p); this.hiss(170, 46, 2.6, 1.0 * v, .5, 2, .03, p); }
  thunder() { this.hiss(140, 42, 3.8, .75, .5, 2, .5); this.hiss(320, 90, 1.6, .22, .5, 2, .1); }
  giantStep(v, p) { this.tone(44, 21, 1.6, .9 * v, 'sine', 2, 0, .02, p); this.hiss(120, 45, 1.8, .55 * v, .5, 2, .05, p); }
  // ---- the ones that call
  call(b) { const c = this.c; if (!c) return; const t = c.currentTime + .05, base = { jungle: 41, desert: 34, ocean: 37, space: 29 }[b] || SOUND[b]?.call || 38, D = 6.5, G = this.bus((Math.random() - .5) * .5, 2); for (const [r, g, ty] of [[1, .42, 'sawtooth'], [1.006, .36, 'sawtooth'], [1.5, .15, 'sawtooth'], [2.01, .13, 'triangle'], [3.18, .05, 'sawtooth']]) { const o = c.createOscillator(), a = c.createGain(), F = c.createBiquadFilter(), v = c.createOscillator(), vg = c.createGain(); o.type = ty; F.type = 'lowpass'; F.Q.value = 6; F.frequency.setValueAtTime(90, t); F.frequency.linearRampToValueAtTime(540, t + 2.2); F.frequency.linearRampToValueAtTime(110, t + D); const f = base * r; o.frequency.setValueAtTime(f * .84, t); o.frequency.linearRampToValueAtTime(f * 1.16, t + 1.9); o.frequency.linearRampToValueAtTime(f * 1.05, t + 3.6); o.frequency.linearRampToValueAtTime(f * .62, t + D); v.frequency.value = 5.3; vg.gain.value = f * .018; v.connect(vg).connect(o.frequency); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 1.5); a.gain.setValueAtTime(g, t + 3.2); a.gain.linearRampToValueAtTime(0, t + D); o.connect(F).connect(a).connect(G); o.start(t); v.start(t); o.stop(t + D + .1); v.stop(t + D + .1); } this.hiss(90, 60, 5, .3, .7, 2, 1.4); }
  choir() { const c = this.c; if (!c) return; const t = c.currentTime + .05, D = 7.5; for (const n of [0, 1, 6, 7, 13, 18]) { const f = 110 * Math.pow(2, n / 12), o = c.createOscillator(), o2 = c.createOscillator(), a = c.createGain(), v = c.createOscillator(), vg = c.createGain(); o.type = o2.type = 'sawtooth'; o.frequency.setValueAtTime(f * .985, t); o.frequency.linearRampToValueAtTime(f, t + 2.6); o2.frequency.value = f * 1.007; v.frequency.value = 4.6 + n * .07; vg.gain.value = f * .009; v.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(.17, t + 2.2 + n * .06); a.gain.linearRampToValueAtTime(.12, t + 4.6); a.gain.linearRampToValueAtTime(0, t + D); const G = this.bus(Math.sin(n * 2) * .7, 2); for (const [ff, q, g] of [[640, 7, .9], [1080, 9, .5], [2500, 11, .16]]) { const F = c.createBiquadFilter(), fg = c.createGain(); F.type = 'bandpass'; F.frequency.setValueAtTime(ff * .8, t); F.frequency.linearRampToValueAtTime(ff, t + 3); F.Q.value = q; fg.gain.value = g; o.connect(F); o2.connect(F); F.connect(fg).connect(a); } a.connect(G); for (const x of [o, o2, v]) { x.start(t); x.stop(t + D + .1); } } }
  awake() { this.tone(70, 19, 4.5, 1.0, 'sine', 2, .0, .01); this.hiss(60, 900, 2.4, .5, .6, 2, 2.2); this.call('space'); for (const f of [622, 659, 932, 988]) this.tone(f, f * .985, 6, .028, 'sine', 2, .4, 2.4); }
  portal() { this.hiss(200, 3200, 1.6, .42, .6, 2, .6); [110, 116.5, 164.8, 220].forEach((f, i) => this.tone(f, f * 1.005, 4.2, .10, 'triangle', 2, i * .05, 1.0)); this.tone(62, 24, 1.8, .7, 'sine', 2); }
  ember() { [392, 587, 784].forEach((f, i) => this.tone(f, f, 1.8, .045, 'triangle', 2, i * .09, .05)); this.hiss(900, 2600, .6, .16, .8, 1, .12); }
  die(k) { if (k === 'laser') { this.tone(900, 40, 1.2, .3, 'sawtooth', 2); this.hiss(4000, 100, 1.4, .6, .5, 2); } else if (/drown|swept/.test(k)) { this.hiss(900, 120, 1.2, .7, .5, 1); this.tone(140, 45, .8, .3); } else if (/void|fell/.test(k)) this.hiss(900, 60, 2.6, .5, .6, 2, .3); else { this.tone(130, 26, .6, 1.0); this.hiss(1800, 120, .35, .8, .5, 1); } [55, 58.3, 82.4].forEach((f, i) => this.tone(f * 1.01, f * .97, 4.5, .20, 'sawtooth', 2, .45 + i * .04, .5)); this.tone(58, 27, 2.2, .8, 'sine', 2, .45); }
  world(b) { this.b = b; if (!this.c) return; const t = this.c.currentTime, S = { jungle: [420, .10, 4200, .022], desert: [300, .19, 1500, .04], ocean: [210, .38, 3200, .085], space: [80, .24, 500, .010] }[b] || SOUND[b].air; this.a1.F.frequency.setTargetAtTime(S[0], t, .3); this.a1.g.gain.setTargetAtTime(S[1], t, .4); this.a2.F.frequency.setTargetAtTime(S[2], t, .3); this.a2.g.gain.setTargetAtTime(S[3], t, .4); this.lp.frequency.setTargetAtTime(SOUND[b]?.muffle || 20000, t, .25); this.root = { jungle: 48.99, desert: 46.25, ocean: 41.2, space: 38.89 }[b] || SOUND[b].root; for (const [o, r] of this.dos) o.frequency.setTargetAtTime(this.root * r, t, 1.2); }
  update(t, danger, playing, speed = 0, mad = 0) { const c = this.c; if (!c) return; const n = c.currentTime; this.hum.gain.setTargetAtTime(playing ? .02 + danger * danger * .21 : 0, n, .1); this.hf.frequency.setTargetAtTime(150 + danger * 1500, n, .1); if (this.b === 'ocean' || this.b === 'desert') this.a1.F.frequency.setTargetAtTime((this.b === 'ocean' ? 210 : 300) * (1 + .4 * Math.sin(t * .7)), n, .2);
    this.wind.g.gain.setTargetAtTime(Math.min(.16, speed * speed * .0016), n, .12); this.wind.F.frequency.setTargetAtTime(420 + speed * 75, n, .12); this.drone.gain.setTargetAtTime(.055 + .05 * danger + .05 * mad, n, .8); this.df.frequency.setTargetAtTime(190 + 90 * Math.sin(t * .19) + danger * 420 + mad * 500, n, .4);
    for (const [w, a, q] of [[this.w1, 5.1, 1700], [this.w2, 6.7, 2700]]) { w.g.gain.setTargetAtTime(mad * mad * .5 * Math.max(0, Math.sin(t * a) * Math.sin(t * a * .37 + 1)), n, .02); w.F.frequency.setTargetAtTime(q * (1 + .35 * Math.sin(t * a * 1.7)), n, .02); }
    if (playing && this.b === 'jungle' && Math.random() < .004) { const f = 900 + Math.random() * 900; for (let i = 0; i < 4; i++) this.tone(f, f * .82, .16, .02, 'sine', 2, i * .19, .03, Math.random() * 2 - 1); }
    // war drums: sparse and far away, closing in as the wall does
    const sp = 60 / (72 + danger * 58) / 2; while (playing && this.next < n + .15) { const w = Math.max(0, this.next - n), s = this.step_++ % 16; const big = [0, 6].includes(s) || (danger > .3 && s === 8) || (danger > .55 && [3, 11, 14].includes(s)) || (danger > .8 && s % 2 === 0), lil = danger > .2 && [4, 7, 12, 15].includes(s); if (big) { const g = .24 + .30 * danger; this.tone(92, 38, .46, g, 'sine', 2, w); this.hiss(420, 120, .10, g * .5, .8, 2, .003, 0, w); } if (lil) this.tone(150, 82, .16, .06 + .12 * danger, 'sine', 1, w, .004, s % 8 < 4 ? -.3 : .3); this.next += sp; } if (!playing) this.next = n + .1; }
}
