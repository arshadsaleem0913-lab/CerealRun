// Game loop, input, quality control and screens.
import { THREE, U, TEX, loadTextures, loadModels, need, ready, PACK, L, clamp, smooth, lerp } from './core.js';
import { buildAssets, MAT } from './assets.js';
import { ENV, dome, bakeSkies, setSky, bolt, PLANET } from './sky.js';
import { Post } from './post.js';
import { Section, ORDER, NAMES, LINES, DEF, reflection } from './world.js';
import { flash as titanFlash, flameCol } from './titans.js';
import { initFX, fx } from './fx.js';
import { Laser } from './laser.js';
import { Player, RUN } from './player.js';
import { patterns } from './charms.js';
import { Sound } from './audio.js';
const $ = id => document.getElementById(id), touch = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches;
document.body.classList.toggle('touch', touch);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('oblivion.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('oblivion.' + k, JSON.stringify(v)); } catch { } } };
const opt = Object.assign({ q: 'auto', sens: 1, fov: 66, snd: true, mot: !matchMedia('(prefers-reduced-motion:reduce)').matches, world: 'jungle' }, store.get('opt', {}));
const WHY = { thorn:'Pierced by a thorn', skullBite:'Caught by the leaping skulls', reefFangs:'Caught by the shoal', sharkBite:'Taken by the reef shark', kraken:'Dragged beneath the tide', sandworm:'Taken by the sandworm', roadStone:'Shattered', roadLoom:'Unravelled', roadScan:'Erased', flytrap:'Swallowed by the bloom', roadGuard:'Caught in the crush', skyStrike:'Knocked from the heights', crossfire:'Caught in crossfire', crushedBelow:'Buried alive', blades:'Cut apart', sweepRoute:'Cut down', surge:'Overtaken', ambush:'Caught below', drown: { jungle: 'The water keeps you', desert: 'Swallowed', ocean: 'Lost at sea' }, swept: 'Carried off', void: 'It lets you fall', fell: 'You fell', laser: 'Unmade', boulder: 'Crushed', wheel: 'Broken on the wheel', mine: 'Crushed', ray: 'Taken', ram: 'Impaled', axe: 'Cleaved', anchor: 'Crushed', worm: 'Devoured', eel: 'Devoured', lightning: 'Struck down', plasma: 'Burned hollow', geyser: 'Burned hollow', spores: 'You breathed it in', sword: 'Cleaved', hand: 'Swatted', tentacle: 'Crushed', arrow: 'Pierced', roller: 'Crushed', column: 'Crushed' };
const Q = { low: { msaa: 0, fxaa: true, ao: false, rays: true, vol: false, refl: false, shadow: 1024, max: 1.6, lod: .35 }, med: { msaa: 2, fxaa: true, ao: true, rays: true, vol: true, refl: false, shadow: 1536, max: 1.3, lod: .7 }, high: { msaa: 4, ao: true, rays: true, vol: true, vdiv: 3, refl: true, shadow: 2048, max: 1.5, lod: 1 } };

let renderer, post, scene, cam, sun, hemi, laser, player, cur, next, pending, state = 'load', T = 0, runT = 0, tier = 'high', scale = 1, best = store.get('bestm', 0), count = 0, startB = 0, seed = (Math.random() * 1e6) | 0, flash = 0, lastHit = 0, stormT = 4, stare = 0, zoom = 0; const lamps = [];
const look = { yaw: 0, pitch: 0, behind: false }, snd = new Sound(), held = {}, inp = { f: 0, r: 0, sprint: false, hold: false }, stick = { x: 0, y: 0, run: false }; let locked = false;

function setTier(t) { tier = t; const q = Q[t]; Section.prototype.volumetric = q.vol; Section.prototype.detail = q.lod; scale = Math.min(q.max, window.devicePixelRatio || 1); sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; for (const k in MAT) { const m = MAT[k]; if (m?.isMaterial && m.alphaTest > 0 && m.alphaToCoverage !== q.msaa > 0) { m.alphaToCoverage = q.msaa > 0; m.needsUpdate = true; } } resize(); }
let rw = 0, rh = 0, rq = '', baseFov = 66;
function resize() { const w = innerWidth || 800, h = innerHeight || 600, a = Math.max(2, Math.round(w * scale)), b = Math.max(2, Math.round(h * scale)); if (a !== rw || b !== rh || rq !== tier) { rw = a; rh = b; rq = tier; renderer.setSize(a, b, false); post.setSize(a, b, Q[tier]); reflRT.setSize(Math.max(64, a >> 1), Math.max(64, b >> 1)); } cam.aspect = w / h; baseFov = w > h ? opt.fov : Math.min(92, opt.fov + 16); cam.updateProjectionMatrix(); }
let reflRT; const rcam = new THREE.PerspectiveCamera(), v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function reflect(level) { // mirrored view for still water
  const p = cam.position, d = v3(), up = v3(0, 1, 0).applyQuaternion(cam.quaternion); cam.getWorldDirection(d); rcam.position.set(p.x, 2 * level - p.y, p.z); rcam.up.set(-up.x, up.y, -up.z); rcam.lookAt(p.x + d.x, 2 * level - (p.y + d.y), p.z + d.z); rcam.projectionMatrix.copy(cam.projectionMatrix); rcam.projectionMatrixInverse.copy(cam.projectionMatrixInverse); rcam.updateMatrixWorld(); rcam.matrixWorldInverse.copy(rcam.matrixWorld).invert();
  reflection.mat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(rcam.projectionMatrix).multiply(rcam.matrixWorldInverse);
  dome.visible = false; U.uClipY.value = level - .12; const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(reflRT); renderer.clear(); renderer.render(scene, rcam); renderer.shadowMap.autoUpdate = au; U.uClipY.value = -1e4; dome.visible = true;
}
function render() {
  const b = cur.biome, q = Q[tier], e = ENV[b]; dome.position.copy(cam.position);
  { // the shadow frustum follows you, moving in whole texels so edges never crawl
    const s = e.sun, r = v3().crossVectors(v3(0, 1, 0), s).normalize(), u = v3().crossVectors(s, r), c = v3(player.x * .6, 0, cam.position.z - 27), t = 96 / sun.shadow.mapSize.x, a = Math.round(c.dot(r) / t) * t, d = Math.round(c.dot(u) / t) * t, f = c.dot(s); c.set(0, 0, 0).addScaledVector(r, a).addScaledVector(u, d).addScaledVector(s, f); sun.target.position.copy(c); sun.position.copy(s).multiplyScalar(130).add(c); sun.target.updateMatrixWorld(); }
  cam.updateMatrixWorld(); reflection.on.value = 0; const mr = cur.def?.mirror; if (q.refl && (b === 'jungle' || mr !== undefined)) { reflection.tex.value = U.uNoise.value; reflect(mr ?? cur.med); reflection.on.value = 1; reflection.tex.value = reflRT.texture; } post.render(scene, cam, e, sun);
}
function lightFlames(dt) { // two real lights jump to whichever fires matter most right now
  const g = player, list = []; for (const p of cur.lampPts.length ? cur.flamePts.concat(cur.lampPts) : cur.flamePts) if (p[3] > .5) { const d = Math.hypot(p[0] - g.x, (p[2] - g.z + 5) * .8); if (d < 34) list.push([d, p]); } list.sort((a, b) => a[0] - b[0]);
  lamps.forEach((l, i) => { const p = list[i]?.[1], fl = .84 + .10 * Math.sin(T * 13 + i * 4) + .08 * Math.sin(T * 29 + i); if (p && l.userData.p !== p) { l.userData.k = 0; l.userData.p = p; } const k = l.userData.k = Math.min(1, (l.userData.k || 0) + dt * 3), w = p ? k * smooth(34, 24, list[i][0]) : 0; if (p) l.position.set(p[0], p[1] + .62, p[2] + .3); l.intensity = 30 * w * fl; post.flame[i]?.set(l.position.x, l.position.y, l.position.z, w * fl); });
}
async function fetchAhead() { const i = ORDER.indexOf(cur.biome); for (let k = 1; k < ORDER.length; k++) { const w = ORDER[(i + k) % ORDER.length]; if (!PACK[w] || ready.has(w)) continue; try { await need(w); } catch { } } } // the worlds to come, nearest first
const mkSection = (n, s0) => new Section(ORDER[(startB + n) % ORDER.length], s0, Math.min(2.2, n * .30), seed * 131 + n * 17 + 5, Math.floor(n / ORDER.length));
function show(sec) {
  cur = sec;
  $('omen').hidden = true;
  $('crouch').classList.remove('biteCue','roadCue');
  $('jump').classList.remove('roadCue');
  $('crouch').hidden = $('hold').hidden = false;
  $('crouch').textContent='Crouch';
  $('jump').textContent='Jump';
  $('routeHint').hidden = true;
  held.duck = held.ctrl = held.finger = held.duckTap = 0;
  $('crouch').setAttribute('aria-pressed', 'false');
  scene.add(sec.group); sec.group.visible = true; setSky(sec.biome, scene, sun, hemi); fx.weather.set(sec.biome); snd.world(sec.biome); bolt.w = 0; titanFlash.value = 0; const f = ENV[sec.biome].flame; flameCol.value.setRGB(...f); MAT.fc.value.setRGB(...f); lamps.forEach(l => { l.color.setRGB(...f); l.userData.p = null; }); cur.pl = player; MAT.glyph.setRGB(...(sec.def?.glyph ? sec.def.glyph : sec.biome === 'space' ? [.5, .6, 3] : sec.biome === 'ocean' ? [.2, 1.8, 1] : [2.0, .42, .10])); MAT.eelGlow.setRGB(...(sec.biome === 'space' ? [.5, .6, 3] : [.25, 1.7, 1.1])); stare = 0; }
function compile(sec) {
  if(sec.compiling)return sec.compiling;
  renderer.setRenderTarget(post.scene);
  const visible=sec.group.visible;
  sec.group.visible=true;
  try {
    sec.compiling=renderer.compileAsync(sec.group,cam,scene)
      .catch(err=>console.warn('Shader warm-up failed',err))
      .finally(()=>{sec.compiling=null;});
    return sec.compiling;
  } finally {
    sec.group.visible=visible;
    renderer.setRenderTarget(null);
  }
}
function queueNext() { next = mkSection(count + 1, cur.end + (cur.biome === 'desert' ? 2 : 1)); next.group.visible = false; scene.add(next.group); next.compiled = false; }
function newRun(sec) { for (const s of [cur, next]) if (s && s !== sec) s.dispose(); next = null; count = 0; show(sec); player.reset(sec); laser.z = sec.z0 + 27; laser.on = false; runT = 0; look.yaw = look.pitch = 0; Object.assign(post.fx, { hit: 0, danger: 0, water: 0, fade: 0, flash: 0, mad: 0 }); flash = 0; queueNext(); U.uLaserZ.value = laser.z; laser.update(0, 0, 0); sec.update(T, 0, sec.z0, true); }
function enterNext() { if (!next.loaded) { const at = next.s0, i = ORDER.indexOf(next.biome); next.dispose(); let k = i; do k = (k + 1) % ORDER.length; while (PACK[ORDER[k]] && !ready.has(ORDER[k])); startB += (k - i + ORDER.length) % ORDER.length; next = mkSection(count + 1, at); scene.add(next.group); } // still downloading: take the next world that is here
  next.finish(); const old = cur; old.group.visible = false; count++; show(next); next = null; fetchAhead(); flash = 1; post.fx.flashCol.setRGB(.86, .84, .76); snd.portal(); card(); setTimeout(() => { old.dispose(); if (state !== 'load' && !next) queueNext(); }, 60); cur.update(T, 0, player.z, true); if (player.on) player.on = null; }
let cardTO; function card() { $('cardt').textContent = NAMES[cur.biome]; $('cardl').textContent = LINES[cur.biome]; $('card').classList.add('on'); clearTimeout(cardTO); cardTO = setTimeout(() => $('card').classList.remove('on'), 4300); }
function screen(s) { for (const k of ['menu', 'pause', 'over']) $(k).hidden = k !== s; $('hud').hidden = !!s; }

// ---------- what each event in the world sounds and feels like
const EV = { vineGrip:[12,.12], vineRelease:[12,.08], thornShot:[41,0], boneLeap:[16,.1], shoal:[22,0], swimKick:[6,0], bikeStart:[12,.11], motor:[8,0], wakeRush:[28,.06], roadDodge:[24,.08], vineWake:[35,0], vineStrike:[23,.08], vineBite:[17,.32], routeAlarm:[24,0], routeShot:[18,.06], routeWind:[26,0], routeFire:[30,.27], routeHint:[15,0], blade: [13, .25], windup: [26, .2], slam: [44, 2.4], draw: [24, 0], loose: [26, .8], rumble: [24, .8], burst: [26, 1.5], jet: [13, .15], thud: [22, .9], crack: [9, .35], bolt: [30, 1.4] };
for (const d of Object.values(DEF)) { Object.assign(EV, d.events); Object.assign(Sound.prototype, d.sfx); }
function events() {
  const g = player; for (const e of cur.events) {
    const dx = e.x - g.x, dz = e.z - g.z, d = Math.hypot(dx, dz), y = e.type === 'invoke' ? cam.rotation.y : look.yaw, pan = clamp((dx * Math.cos(y) - dz * Math.sin(y)) / (d + 3), -.9, .9);
    if (e.type === 'step') { const v = clamp(1.25 - e.far / 900, .15, 1); snd.giantStep(v * .8, pan * .5); g.shake = Math.max(g.shake, v * .7); continue; } if (e.type === 'awake') { snd.awake(); g.shake = Math.max(g.shake, 2.2); continue; }
    const [rg, sh] = EV[e.type] || [20, 0], v = clamp(1 - d / rg); if (v > 0) { snd[e.type]?.(v * v * .4 + v * .6, pan); g.shake = Math.max(g.shake, sh * v); } if (e.type === 'bolt' && d < 30) { bolt.set(dx * .1, .5, -1, 2.0 * v + .4); }
  } cur.events.length = 0;
  for (const c of cur.cues || []) if (!c.done && cur.k > c.k && state === 'play' && !g.dead) { c.done = 1; c.type === 'call' ? snd.call(cur.biome) : snd[c.type]?.(); if (c.type === 'call') g.shake = Math.max(g.shake, .8); }
}
// ---------- looking too long at the thing on the horizon
const gazeDir = v3(), camDir = v3();
function gaze(dt) {
  const id = cur.idol; let on = 0; if (id && id.on(cur.k) && state === 'play' && !player.dead) { if (id.sun) gazeDir.copy(U.uSunDir.value); else if (id.follow) gazeDir.copy(PLANET); else { if (id.track) gazeDir.copy(id.track.o.position).setY(id.track.s * 9.2); else gazeDir.set(id.x, id.y, id.z); gazeDir.sub(cam.position).normalize(); } cam.getWorldDirection(camDir); on = Math.acos(clamp(camDir.dot(gazeDir), -1, 1)) < id.r && !look.behind ? 1 : 0; }
  stare = clamp(stare + (on ? dt / 3.4 : -dt / 1.1)); const m = smooth(.30, 1, stare); post.fx.mad += (m - post.fx.mad) * Math.min(1, dt * 4); zoom += ((on ? smooth(0, .8, stare) : 0) - zoom) * Math.min(1, dt * 1.6);
}

// ---------- one tick of the game, free of any drawing so it can be tested alone
function step(dt) {
  T += dt; U.uTime.value = T; const g = player, playing = state === 'play'; cam.getWorldDirection(camDir); cur.eye = camDir; cur.px = g.x; cur.update(T, dt, g.z);
  if (playing) {
    runT += dt; inp.f = clamp((held.f ? 1 : 0) - (held.b ? 1 : 0) + stick.y, -1, 1); inp.r = clamp((held.r ? 1 : 0) - (held.l ? 1 : 0) + stick.x, -1, 1); inp.sprint = !!(held.s || stick.run); inp.hold = !!held.j;
    inp.crouch = !!(held.duck || held.ctrl || held.finger || held.duckTap);
    held.duckTap=0;
    g.update(dt, T, cur, laser.z, inp, look.behind ? look.yaw : look.yaw); if (!g.dead && g.z < cur.gateZ) enterNext();
    if (g.z < g.start - 3) laser.on = true; if (laser.on && !g.dead) { const v = 2.7 + Math.min(2.3, g.dist * .0032) - (runT < 8 ? .7 : 0); laser.z -= v * dt; laser.z = Math.min(laser.z, g.z + 36); } else if (g.dead) laser.z -= (g.dead === 'laser' ? 9 : 5) * dt;
    const nm = !g.dead ? cur.nearMiss(g.x, g.z) : 9; if (nm < 1.3 && T - lastHit > .6) { lastHit = T; snd.whoosh(clamp(1.4 - nm)); g.shake = Math.max(g.shake, .6); }
    if (g.dead && g.deadT > 2.1) over();
  }
  if (cur.biome === 'ocean') { stormT -= dt; bolt.w = Math.max(0, bolt.w - dt * (2.2 + 9 * Math.random())); if (stormT < 0) { stormT = 3.5 + Math.random() * 6; bolt.set((Math.random() - .5) * 1.8, .16 + Math.random() * .3, -1, 3.4); snd.thunder(); } hemi.intensity = ENV.ocean.hemi[2] * (1 + bolt.w * 1.1); }
  events(); const gap = laser.z - g.z, dg = playing || state === 'pause' ? smooth(17, 2.5, gap) : 0, f = post.fx; laser.update(dt, g.x, g.z); g.shake = Math.max(dg * .9, g.shake - dt * 2.0); g.danger = dg;
  f.danger += (dg * (g.dead ? .4 : 1) - f.danger) * Math.min(1, dt * 6); f.speed += ((opt.mot ? g.run * g.amt * .75 + (g.fell ? .8 : 0) : 0) - f.speed) * Math.min(1, dt * 6); f.hit = Math.max(0, f.hit - dt * 1.6); flash = Math.max(0, flash - dt * (g.dead ? 1.5 : .75)); f.flash = flash * flash;
  if (g.dead && !g.felt) { g.felt = 1; if (g.dead === 'laser') { f.flashCol.setRGB(1, .30, .16); flash = 1.35; } else if (!/drown|swept|void|fell/.test(g.dead)) { f.hit = 1; g.shake = 3; if (/lightning|plasma|geyser/.test(g.dead)) { f.flashCol.setRGB(.9, .95, 1); flash = 1; } } } if (!g.dead) g.felt = 0;
  const wet = g.dead && /drown|swept/.test(g.dead) && cur.biome !== 'desert'; f.water += ((wet ? 1 : 0) - f.water) * Math.min(1, dt * 9); const swallowed=g.dead==='flytrap';
  const fade=swallowed?smooth(.16,.44,g.deadT):g.dead?smooth(.8,2.1,g.deadT)*.62:0;
  f.fade+=(fade-f.fade)*Math.min(1,dt*(swallowed?15:5));
  lightFlames(dt); gaze(dt); snd.update(T, dg, playing && !g.dead, playing ? Math.hypot(g.vx, g.vz, g.vy) : 0, f.mad); return gap;
}
// An off-screen caster gets the same readable tell as one in front of the camera.
function omen(g) {
  const o = $('omen'), w = cur.warning;
  o.hidden = !w || !!g.dead;
  if (o.hidden) return;
  const dx = w.x - g.x, dz = w.z - g.z, yaw = cam.rotation.y;
  const side = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / (Math.hypot(dx, dz) || 1);
  const ahead = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
  const dir = side < -.13 ? '‹ Left' : side > .13 ? 'Right ›' : ahead > 0 ? 'Ahead' : 'Behind';
  const label = dir + ' · ' + w.type;
  if ($('bearing').textContent !== label) $('bearing').textContent = label;
  if (o.dataset.type !== w.type || $('action').textContent!==patterns[w.type].action) {
    o.dataset.type = w.type;
    $('action').textContent = patterns[w.type].action;
  }
  const window = w.type === 'low' ? .36 : w.type === 'high' ? .44 : .58;
  o.classList.toggle('now', w.eta <= window);
  const k = w.charge !== undefined ? .4 * w.charge : .4 + .6 * clamp(1 - w.eta / 1.7);
  $('meter').firstChild.style.transform = 'scaleX(' + k + ')';
}
function bloomOmen(g){
  const o=$('omen'),b=cur.route.bloomCue;
  const r=cur.route,q=r.thornCue;
  const grip=!g.dead && g.parkour && g.support?.vine && !g.vineReach && r.u(g.z)>g.support.b-6;
  const nowShot=!!q?.called && !g.dead;
  $('jump').classList.toggle('roadCue',!!grip || (nowShot && q.type==='low'));
  $('crouch').classList.toggle('roadCue',nowShot && q.type==='high');
  if(q && !g.dead){
    o.hidden=false;o.dataset.type=q.type;
    o.classList.toggle('now',q.called);
    const direction=q.side*r.sign<0?'‹ Left':'Right ›';
    const dodge=q.type==='standard'?(!q.locked?'Sidestep':q.dir*r.sign>0?'Move right ›':'‹ Move left'):q.type==='low'?'Jump':'Crouch';
    const label=direction+' · '+q.type+' thorn';
    const action=dodge+(q.called && q.type!=='standard'?' now':'');
    if($('bearing').textContent!==label)$('bearing').textContent=label;
    if($('action').textContent!==action)$('action').textContent=action;
    $('meter').firstChild.style.transform='scaleX('+clamp(1-q.eta/(q.travel+q.wind))+')';
    return;
  }
  o.hidden=!b || !!g.dead;
  const now=!o.hidden && b.locked;
  $('crouch').classList.toggle('biteCue',now);
  if(o.hidden)return;
  o.dataset.type='bloom';
  o.classList.toggle('now',now);
  const direction=b.overhead?'Above':b.side*cur.route.sign<0?'‹ Left':'Right ›';
  const label=direction+' · '+(touch?'Tap Crouch':'C / Ctrl');
  const action=now?'Slide now':'Get ready';
  if($('bearing').textContent!==label)$('bearing').textContent=label;
  if($('action').textContent!==action)$('action').textContent=action;
  $('meter').firstChild.style.transform='scaleX('+b.charge+')';
}
function roadOmen(g,q){
  const o=$('omen');
  o.hidden=!q || !!g.dead;
  if(o.hidden)return;
  const side=q.dir*cur.route.sign;
  const skull=q===cur.route.skullCue;
  const action=skull?(q.action==='duck'?'Slide':'Jump')+ (q.called?' now':''):
    !q.locked?'Get ready':q.action==='move'?(side<0?'‹ Move left':'Move right ›'):q.action==='duck'?'Duck':'Jump';
  const label=skull?(q.called?(q.action==='duck'?(touch?'Tap Crouch':'C / Ctrl'):(touch?'Hold Jump':'Hold Space')):'Skulls · Get ready'):q.name+' · '+(q.called?'Now':'Incoming');
  if($('bearing').textContent!==label)$('bearing').textContent=label;
  if($('action').textContent!==action)$('action').textContent=action;
  o.dataset.type=q.action==='duck'?'high':q.action==='move'?'rush':'low';
  o.classList.toggle('now',q.called);
  const k=skull && !q.called?.36*q.charge:q.locked?.36+.64*clamp(1-q.eta/q.travel):.36*clamp((T-q.start)/q.wind);
  $('meter').firstChild.style.transform='scaleX('+k+')';
}
let hudT = 0;
function hud(gap) { const g = player;
  if(touch){
    const jump=g.swimming?'Rise':'Jump';
    if($('jump').textContent!==jump){
      $('jump').textContent=jump;
      $('crouch').textContent=g.swimming?'Dive':'Crouch';
    }
    if($('crouch').hidden!==g.riding)$('crouch').hidden=$('hold').hidden=g.riding;
  }
  const cue=cur.route.skullCue || cur.route.roadCue;
  if(touch && cur.route.incoming){
    const press=!g.dead && cue?.called && cue.action;
    $('jump').classList.toggle('roadCue',press==='jump');
    $('crouch').classList.toggle('roadCue',press==='duck');
  }
  if(cue)roadOmen(g,cue);
  else if (cur.biome === 'heaven') omen(g);
  else if(cur.route.incoming)$('omen').hidden=true;
  if(cur.route.blooms)bloomOmen(g);
  const stamina=$('st');
  stamina.firstChild.style.width=(g.parkour?100:g.st)+'%';
  const mode=g.parkour?'bar free':g.winded?'bar dry':'bar';
  if(stamina.className!==mode){
    stamina.className=mode;
    stamina.setAttribute('aria-label',g.parkour?'Unlimited stamina':'Stamina');
  }
  if (T - hudT < .1 && T > hudT) return; hudT = T;
  const hint=cur.route.hint(g,touch);
  $('routeHint').hidden=!hint;
  if ($('routeHint').textContent!==hint) $('routeHint').textContent=hint;
  $('score').textContent = Math.round(g.start - g.best) + ' m'; $('best').textContent = best ? 'Best ' + best + ' m' : ''; $('gapt').textContent = laser.on ? 'Laser ' + Math.max(0, Math.round(gap)) + ' m behind' : 'Laser waiting'; $('gapb').style.width = clamp(1 - gap / 36) * 100 + '%'; $('tip').style.opacity = state === 'play' && g.start - g.best < 14 ? 1 : 0; }
function over() { state = 'over'; const n = Math.round(player.start - player.best), nb = n > best; if (nb) { best = n; store.set('bestm', n); } const w = player.dead==='routeTrap'?cur.route.theme[4]:cur.def?.why?.[player.dead] || WHY[player.dead] || 'You died'; $('why').textContent = typeof w === 'string' ? w : w[cur.biome]; $('res').textContent = `You ran ${n} metres. ${nb ? 'No one has gone further.' : 'Your furthest is ' + best + '.'}`; const same = cur.biome === opt.world; $('retry').hidden = same; $('retry').textContent = 'Try ' + NAMES[cur.biome] + ' again'; $('retry').dataset.k = cur.biome; screen('over'); document.exitPointerLock?.(); seed = (Math.random() * 1e6) | 0; startB = ORDER.indexOf(opt.world); pending = mkSection(0, 0); if (!touch) $('again').focus({ preventScroll: true }); }
function lock() { try { const p = $('c').requestPointerLock?.(); p?.catch?.(() => { }); } catch { } }
function play(world) { const w = typeof world === 'string' ? world : opt.world; snd.start(); snd.set(opt.snd); if (state !== 'pause' && PACK[w] && !ready.has(w)) { fetching(w).then(() => play(w)); return; } if (state === 'over' || state === 'menu') { if (state === 'over' || player.best < cur.z0 - .5 || cur.biome !== w) { startB = ORDER.indexOf(w); let s = pending && pending.biome === w ? pending : null; if (!s) { pending?.dispose(); s = mkSection(0, 0); } pending = null; s.finish(); newRun(s); } } state = 'play'; screen(null); snd.world(cur.biome); $('tip').textContent = cur.biome === 'heaven'
    ? (touch ? 'Hold Crouch for high charms. Jump over low ones.' : 'Hold C or Left Ctrl for high charms. Jump over low ones. Use the bells for cover.')
    : touch ? 'Push the stick to run, all the way to sprint. Drag on the right to look.' : 'Shift to sprint. Space to jump. Hold Q to look behind you.'; $('touch').hidden = !touch; if (runT === 0) card(); if (!touch) lock(); $('c').focus({ preventScroll: true }); }
function letGo() { $('crouch').setAttribute('aria-pressed', 'false'); for (const k in held) held[k] = 0; stick.x = stick.y = 0; stick.run = false; look.behind = false; }
function pause() { if (state !== 'play' || player.dead) return; state = 'pause'; screen('pause'); letGo(); document.exitPointerLock?.(); $('resume').focus({ preventScroll: true }); }
function fetching(w) { const o = $('play').textContent === 'Run' ? $('play') : null, b = [$('play'), $('again'), $('retry')]; b.forEach(x => x.disabled = true); $('wait').textContent = 'Fetching ' + NAMES[w]; $('wait2').textContent = 'Fetching ' + NAMES[w]; const done = t => { b.forEach(x => x.disabled = false); $('wait').textContent = $('wait2').textContent = t; }; return need(w, k => { $('wait').textContent = $('wait2').textContent = `Fetching ${NAMES[w]}, ${Math.round(k * 100)}%`; }).then(() => done(''), e => { done('That world did not load. Check your connection and try again.'); throw e; }); }
function menu(force) { if (PACK[opt.world] && !ready.has(opt.world)) { const w = opt.world; fetching(w).then(() => { if (opt.world === w && state === 'menu') menu(true); }).catch(() => { }); if (state === 'menu') return; opt.world = 'jungle'; worlds(); } state = 'menu'; if (force || player.best < cur.z0 - .5 || player.dead || cur.biome !== opt.world || count) { startB = ORDER.indexOf(opt.world); pending?.dispose(); pending = null; const s = mkSection(0, 0); s.finish(); newRun(s); } screen('menu'); }

// ---------- input
const KEY = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 's', ShiftRight: 's', Space: 'j' };
const timedDuck=()=>cur.route.bloomCue?.locked || player.swimming || (cur.route.skullCue?.called && cur.route.skullCue.action==='duck');
const crouchKey = code => code === 'KeyC' ? 'duck' : code === 'ControlLeft' ? 'ctrl' : null;
addEventListener('keydown', e => {
  const crouch = crouchKey(e.code);
  if (crouch && state === 'play') {
    e.preventDefault();
    if(!e.repeat && timedDuck())held.duckTap=1;
    held[crouch] = 1;
    return;
  }
  const k = KEY[e.code]; if (k && k !== 'j') held[k] = 1; if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') pause(); else if (state === 'pause' && e.code === 'KeyP') play(); return; } if (state === 'over' && e.code === 'KeyR') return play(); if (state !== 'play') return; if (k) { e.preventDefault(); if (k === 'j' && !e.repeat) { held.j = 1; player.jump(); } } if (e.code === 'KeyQ') look.behind = true; });
addEventListener('keyup', e => { const k = KEY[e.code] || crouchKey(e.code); if (k) held[k] = 0; if (e.code === 'KeyQ') look.behind = false; });
addEventListener('blur', letGo);
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === $('c'); if (!locked && was && state === 'play') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
const turn = (dx, dy, s) => { look.yaw -= dx * s; look.pitch = clamp(look.pitch - dy * s, -1.4, 1.4); if (look.yaw > Math.PI) look.yaw -= 2 * Math.PI; if (look.yaw < -Math.PI) look.yaw += 2 * Math.PI; };
addEventListener('mousemove', e => { if (state !== 'play' || touch) return; if (locked) turn(clamp(e.movementX, -300, 300), clamp(e.movementY, -300, 300), .0021 * opt.sens); else { look.yaw = -(e.clientX / innerWidth - .5) * 2.4 * Math.min(1.6, opt.sens); look.pitch = -(e.clientY / innerHeight - .5) * 1.4; } });
const cv = $('c'), sk = $('stick'), P = new Map();
cv.addEventListener('pointerdown', e => { if (state !== 'play') return; if (e.pointerType === 'mouse') { if (e.button === 2) look.behind = true; else if (!locked) lock(); return; } try { cv.setPointerCapture(e.pointerId); } catch { } const left = e.clientX < innerWidth * .46 && ![...P.values()].some(p => p.left); P.set(e.pointerId, { left, x: e.clientX, y: e.clientY }); if (left) { sk.style.left = e.clientX + 'px'; sk.style.top = e.clientY + 'px'; sk.classList.add('on'); sk.firstChild.style.transform = ''; } });
cv.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) return; if (p.left) { let dx = e.clientX - p.x, dy = e.clientY - p.y; const d = Math.hypot(dx, dy), R = 56, k = d > R ? R / d : 1; stick.x = clamp(dx * k / (R * .8), -1, 1); stick.y = clamp(-dy * k / (R * .8), -1, 1); if (d < 9) stick.x = stick.y = 0; stick.run = (d > R * 1.12 && -dy > d * .5) || held.lock; sk.classList.toggle('run', !!stick.run); sk.firstChild.style.transform = `translate(${dx * k}px,${dy * k}px)`; } else { turn(e.clientX - p.x, e.clientY - p.y, .0052 * opt.sens); p.x = e.clientX; p.y = e.clientY; } });
const lift = e => { if (e.button === 2) look.behind = false; const p = P.get(e.pointerId); if (!p) return; P.delete(e.pointerId); if (p.left) { stick.x = stick.y = 0; stick.run = false; sk.classList.remove('on', 'run'); } }; addEventListener('pointerup', lift); addEventListener('pointercancel', lift); addEventListener('contextmenu', e => { if (state === 'play') e.preventDefault(); });
const btn = (id, dn, up) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); dn(); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, up); }; btn('jump', () => { held.j = 1; player.jump(); }, () => { held.j = 0; }); btn('behind', () => { look.behind = true; }, () => { look.behind = false; }); btn('hold', () => { held.s = 1; }, () => { held.s = 0; });

const duckButton = $('crouch');
let duckPointer = null;
duckButton.addEventListener('pointerdown', e => {
  if (state !== 'play' || held.finger) return;
  e.preventDefault();
  duckPointer = e.pointerId;
  if (duckButton.hasPointerCapture?.(e.pointerId) === false) {
    try { duckButton.setPointerCapture(e.pointerId); } catch { }
  }
  if(timedDuck())held.duckTap=1;
  held.finger = 1;
  duckButton.setAttribute('aria-pressed', 'true');
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  duckButton.addEventListener(event, e => {
    if (duckPointer !== e.pointerId) return;
    duckPointer = null;
    held.finger = 0;
    duckButton.setAttribute('aria-pressed', 'false');
  });
}

// ---------- screens
function worlds() {
  $('keys').innerHTML = controls.concat([[touch ? 'Hold Crouch' : 'C or Left Ctrl', 'Duck. Press while sprinting to slide']])
    .map(([a, b]) => `<b>${a}</b><span>${b}</span>`).join('');
  $('worlds').innerHTML = ORDER.map(k => `<button id="w-${k}" data-k="${k}" aria-pressed="${k === opt.world}">${NAMES[k]}</button>`).join(''); }
$('worlds').onclick = e => { const k = e.target.dataset.k; if (!k || state !== 'menu' || k === opt.world) return; opt.world = k; store.set('opt', opt); worlds(); $('w-' + k).focus(); setTimeout(menu, 20); };
$('play').onclick = $('again').onclick = $('resume').onclick = () => play(); $('retry').onclick = e => play(e.target.dataset.k); $('home').onclick = $('quit').onclick = () => menu(true);
$('opt').onclick = () => { const o = $('opts'); o.hidden = !o.hidden; $('opt').setAttribute('aria-expanded', !o.hidden); };
$('q').value = opt.q; $('sens').value = opt.sens; $('fov').value = opt.fov; $('snd').checked = opt.snd; $('mot').checked = opt.mot; const save = () => store.set('opt', opt);
$('q').onchange = e => { opt.q = e.target.value; save(); setTier(opt.q === 'auto' ? autoTier() : opt.q); }; $('sens').oninput = e => { opt.sens = +e.target.value; save(); }; $('fov').oninput = e => { opt.fov = +e.target.value; save(); resize(); }; $('snd').onchange = e => { opt.snd = e.target.checked; snd.set(opt.snd); save(); }; $('mot').onchange = e => { opt.mot = e.target.checked; player.motion = opt.mot ? 1 : 0; save(); };
const controls = (touch ? [['Left thumb', 'Run. Push all the way to sprint'], ['Right thumb', 'Drag to look. Hold Jump for height'], ['Near a ledge', 'Keep pushing to haul yourself up']] : [['W A S D', 'Run'], ['Shift', 'Sprint, while your stamina lasts'], ['Space', 'Jump. Hold it to go higher'], ['Mouse', 'Look'], ['Q or right button', 'Look behind you'], ['P or Esc', 'Pause']]);
let fits = null; const autoTier = () => fits || (touch ? (window.TEST ? 'low' : 'med') : 'high');
async function calibrate() { // time a few real frames, then settle on the best picture this device can hold
  const gl = renderer.getContext(), px = new Uint8Array(4), goal = touch ? 11 : 14, draw = () => { const t = performance.now(); render(); renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
  for (;;) {
    draw(); let ms = draw(); if (ms < 90) ms = Math.min(ms, draw(), draw()); const k = Math.sqrt(goal / ms);
    if (k > .8 || tier === 'low') { scale = Math.max(.6, scale * Math.min(1, k)); resize(); fits = tier; return; }
    setTier(tier === 'high' && ms < 90 ? 'med' : 'low'); await compile(cur);
  }
}

// ---------- main loop with automatic resolution
let last = 0, acc = 0, nF = 0, hold = 0, good = 0, ceil = 9;
function view(dt) { player.camera(dt, T, cur, look); if (state === 'menu') menuCam(); cam.fov = baseFov + (player.run * player.amt * 6 + player.bikeView*10 + post.fx.flash * 18) * (opt.mot ? 1 : .3) - zoom * 7; cam.updateProjectionMatrix(); }
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.max(0, now - last); last = now; const dt = clamp(raw / 1000, .002, .05); if (state === 'pause') { render(); return; }
  const n = dt > .026 ? 2 : 1; let gap; for (let i = 0; i < n; i++) gap = step(dt / n); view(dt); if (state === 'play') hud(gap); render();
  if (pending && !pending.ready) pending.work(6); else if (next && !next.ready) next.work(state === 'play' ? 2.5 : 8); else if (next && !next.compiled) { next.compiled = true; hold = 40; next.group.updateMatrixWorld(true); compile(next); }
  if (hold > 0) { hold--; acc = nF = 0; } else if (raw < 250 && next?.ready) { acc += raw; if (++nF >= 45 || acc > 900) { const ms = acc / nF, mx = Math.min(Q[tier].max, devicePixelRatio || 1, ceil); acc = nF = 0; ceil *= 1.004;
      if (ms > 20.5) { good = 0; if (scale > .62) { ceil = scale * .97; scale = Math.max(.6, scale * clamp(Math.sqrt(16.5 / ms), .72, .94)); resize(); hold = 15; } else if (ms > 24 && opt.q === 'auto' && tier !== 'low') { const s = scale; setTier(tier === 'high' ? 'med' : 'low'); fits = tier; ceil = 9; scale = Math.min(scale, s * 1.2); resize(); hold = 40; } }
      else if (ms < 17.6 && scale < mx * .98) { if (++good >= 4) { good = 0; scale = Math.min(mx, scale * 1.07); resize(); hold = 12; } } else good = 0; } }
}
function menuCam() { const t = T * .13; cam.position.set(Math.sin(t) * .8 + .2, 1.9 + .16 * Math.sin(t * 1.7), cur.z0 + 2.4); cam.rotation.set(.085 + .02 * Math.sin(t * .8), .07 * Math.sin(t * .7) + (innerWidth > 800 ? .16 : 0), 0, 'YXZ'); player.hands.visible = false; }

async function boot() {
  const bar = (k, m) => { $('lbar').style.width = k * 100 + '%'; if (m) $('lmsg').textContent = m; }, tick = () => new Promise(r => setTimeout(r, 0));
  try { renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance', stencil: false }); } catch { $('lmsg').textContent = 'This game needs WebGL 2, which this browser or device has turned off.'; return; }
  renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0, 0); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(66, 1, .05, 2600); cam.layers.enable(1); scene.add(cam, dome); hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 270 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; sun.shadow.radius = 2; scene.add(sun, sun.target, hemi); for (let i = 0; i < (touch ? 1 : 2); i++) { const l = new THREE.PointLight(0xffffff, 0, 22, 1.8); lamps.push(l); scene.add(l); }
  $('c').addEventListener('webglcontextlost', e => { e.preventDefault(); pause(); $('pause').querySelector('h2').textContent = 'Reload to continue'; });
  post = new Post(renderer); reflRT = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType });
  try { let a = 0, b = 0; const up = () => bar(a * .34 + b * .26); if (!ORDER.includes(opt.world)) opt.world = 'jungle'; await Promise.all([loadTextures(renderer, k => { a = k; up(); }, touch ? 512 : 0).then(() => need(opt.world)), loadModels(k => { b = k; up(); })]); } catch (e) { $('lmsg').textContent = 'Some of the world did not load. Reload the page to try again.'; console.error(e); return; }
  bar(.62, 'Raising the dead gods'); await tick(); buildAssets(); bar(.74, 'Darkening the sky'); await tick(); bakeSkies(renderer); for (const k in TEX) renderer.initTexture(TEX[k]); initFX(scene); laser = new Laser(scene); player = new Player(cam, snd); player.motion = opt.mot ? 1 : 0; tier = opt.q === 'auto' ? autoTier() : opt.q; if (!Q[tier]) tier = autoTier(); setTier(tier);
  startB = ORDER.indexOf(opt.world); if (startB < 0) { startB = 0; opt.world = 'jungle'; } bar(.78, 'Laying the path'); await tick(); const s = mkSection(0, 0); while (!s.work(30)) { bar(.78 + Math.random() * .06); await tick(); } newRun(s); bar(.90, 'Waking what sleeps'); await tick(); await compile(s); state = 'menu'; view(.016); if (opt.q === 'auto' && !window.TEST) { bar(.95, 'Measuring what you can bear'); await tick(); await calibrate(); } render(); bar(1);
  worlds(); addEventListener('resize', resize); screen('menu'); $('load').style.opacity = 0; setTimeout(() => $('load').remove(), 1000); last = performance.now(); if (!window.TEST) { requestAnimationFrame(frame); setTimeout(fetchAhead, 1500); } window.READY = true;
}
// handle for automated play-testing
window.GAME = { step, render, view, play, menu, hud, look, held, stick, opt, bolt, Section, mkSection, get p() { return player; }, get cur() { return cur; }, get next() { return next; }, get laser() { return laser; }, get state() { return state; }, get T() { return T; }, post: () => post, cam: () => cam, scene: () => scene, renderer: () => renderer, setTier, need, ORDER, get fit() { return [tier, +scale.toFixed(2), fits]; }, MAT, U,
  snap(o) { startB = ORDER.indexOf(o.b); seed = o.seed || 3; const s = new Section(o.b,0,o.d||0,seed*131+5,o.loop||0); s.finish(); newRun(s); state = 'play'; screen(null); }, put(o) { const g = player, z = o.z ?? lerp(cur.z0, cur.z1, o.k || 0); Object.assign(g, { dead: null, x: o.x || 0, z, best: Math.min(g.best, z), y: o.y ?? (cur.floor(o.x || 0, z, 20)?.y ?? 0), vx: 0, vy: 0, vz: 0, ground: o.y === undefined, on: null, climb: null, support:null, parkour:false, swing:null, vineReach:null, canopy:false, vineFlight:false, slide:0, slideReady:0, slideBuffer:0, duckHeld:false, launch:null, fell: false }); laser.on = true; laser.z = z + (o.gap || 24); look.yaw = o.yaw || 0; look.pitch = o.pitch || 0; } };
addEventListener('error', e => { if (state === 'load') $('lmsg').textContent = 'Something failed while loading: ' + e.message; });
boot();
