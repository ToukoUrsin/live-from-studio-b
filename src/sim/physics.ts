// Bumper '36 physics: a custom 2D sim in the table plane. No DOM, no three, seeded.
// Fixed step 1/960 s. The ball moves by swept (continuous) collision against every static capsule and circle,
// so it cannot pass through a wall at any speed; flippers are kinematic tapered capsules whose surface velocity
// goes into the impulse. Gravity along the plane is g*sin(6.5 deg)*5/7 (a rolling solid sphere).
import { buildTable, INCLINE_DEG, type Table, type Seg, type Circle, type FlipperDef } from './table.ts';
import { mulberry32 } from './rng.ts';

export const DT = 1 / 960;
export const MAX_SPEED = 6.0;           // m/s, ball speed cap
const G_PLANE = 9.81 * Math.sin(INCLINE_DEG * Math.PI / 180) * (5 / 7);

export interface Ball { id: number; x: number; y: number; vx: number; vy: number; live: boolean; inLane: boolean; layer: number; px: number; py: number; spin: number; }
export interface Flipper extends FlipperDef { a: number; w: number; pressed: boolean; dead: boolean; }
export type SimEvent =
  | { t: number; type: 'hit'; kind: string; id: string; ball: number; speed: number; x: number; y: number }
  | { t: number; type: 'sensor'; id: string; ball: number; dir: number }
  | { t: number; type: 'drain'; ball: number; x: number }
  | { t: number; type: 'launch'; ball: number; power: number }
  | { t: number; type: 'flip'; side: number; up: boolean };

export interface SimParams { gravity: number; roll: number; kickScale: number; slingKick: number; grip: number; wallGrip: number; flipUpW: number; flipDownW: number; flipAlpha: number; flipE: number; }
/** the wet table once the storm comes true: a third of the rolling drag, rubber that barely grips, hotter kickers */
export const WET_PARAMS: Partial<SimParams> = { roll: 0.015, grip: 0.1, wallGrip: 0.15, kickScale: 1.15 };
/** round 17: an episode's first show on the air plays on a slower table (gravity × FIRST_GRAV); round 18: its own cradle-aim tables (aim-slow*.json) */
export const FIRST_GRAV = 0.85;
export const DEFAULT_PARAMS: SimParams = { gravity: G_PLANE, roll: 0.035, kickScale: 1, slingKick: 1.05, grip: 0.15, wallGrip: 0.25, flipUpW: 50, flipDownW: 24, flipAlpha: 9000, flipE: 0.5 };

let nextBallId = 1;

export class Sim {
  table: Table;
  balls: Ball[] = [];
  flippers: Flipper[];
  events: SimEvent[] = [];
  t = 0;
  rng: () => number;
  p: SimParams;
  plungerPull = 0;          // 0..1 visual + launch power
  toys: Circle[] = [];      // moving bumpers (the cow)
  stats = { maxSpeed: 0, steps: 0, depen: 0 };
  hitCool = new Map<string, number>();
  /** the up-post kicks a ball that comes to rest against it back into play (a dead ball between post and flipper tip never sits there) */
  private upPost: Circle | null = null; private postRest = new Map<number, number>();

  constructor(seed = 1, table: Table = buildTable(), params: Partial<SimParams> = {}) {
    this.table = table; this.upPost = table.circles.find(c => c.id === 'upPost') ?? null;
    this.rng = mulberry32(seed);
    this.p = { ...DEFAULT_PARAMS, ...params };
    this.flippers = table.flippers.map(f => ({ ...f, a: f.rest, w: 0, pressed: false, dead: false }));
  }

  addBall(x: number, y: number, vx = 0, vy = 0): Ball {
    const b: Ball = { id: nextBallId++, x, y, vx, vy, live: true, inLane: false, layer: 1, px: x, py: y, spin: 0 };
    this.balls.push(b); return b;
  }
  serveBall(): Ball { const r = this.table.plungeRest; const b = this.addBall(r.x, r.y); b.inLane = true; return b; }
  ballOnPlunger(): Ball | null {
    const r = this.table.plungeRest;
    for (const b of this.balls) if (b.live && Math.abs(b.x - r.x) < 0.02 && b.y < r.y + 0.03 && Math.abs(b.vy) < 0.15) return b;
    return null;
  }
  /** release the plunger: power 0..1 */
  launch(power: number): boolean {
    const b = this.ballOnPlunger(); if (!b) return false;
    const p = Math.max(0, Math.min(1, power));
    b.vy = 0.55 + 2.25 * p; b.vx = 0;
    this.events.push({ t: this.t, type: 'launch', ball: b.id, power: p });
    return true;
  }
  setFlipper(i: number, down: boolean) {
    const f = this.flippers[i]; if (!f || f.pressed === down) return;
    f.pressed = down; this.events.push({ t: this.t, type: 'flip', side: i, up: down });
  }
  /** nudge the table: the ball sees the opposite impulse */
  nudge(dx: number, dy: number) { for (const b of this.balls) if (b.live && !b.inLane) { b.vx += dx; b.vy += dy; } }

  step(dt = DT) {
    this.t += dt; this.stats.steps++;
    for (const f of this.flippers) this.stepFlipper(f, dt);
    for (const c of this.toys) { c.x += c.vx * dt; c.y += c.vy * dt; }
    for (const b of this.balls) if (b.live) this.stepBall(b, dt);
    if (this.balls.length > 1) this.ballBall();
    if (this.upPost) this.postKick(dt);
    for (const b of this.balls) if (b.live && b.y < this.table.drainY) { b.live = false; this.events.push({ t: this.t, type: 'drain', ball: b.id, x: b.x }); }
    this.balls = this.balls.filter(b => b.live);
  }

  /** a ball resting against the raised up-post (touching it, slower than 8 cm/s) for 0.3 s is kicked back up the middle */
  private postKick(dt: number) {
    const c = this.upPost!; const R = this.table.ballR;
    for (const b of this.balls) {
      const touch = c.on && b.live && Math.hypot(b.x - c.x, b.y - c.y) < c.r + R + 0.0015 && Math.hypot(b.vx, b.vy) < 0.08;
      const k = touch ? (this.postRest.get(b.id) ?? 0) + dt : 0; this.postRest.set(b.id, k);
      if (k > 0.3) { b.vy = 0.95; b.vx = (b.x >= c.x ? 1 : -1) * 0.06; this.postRest.set(b.id, 0); this.events.push({ t: this.t, type: 'hit', kind: 'postkick', id: 'upPost', ball: b.id, speed: 1, x: b.x, y: b.y }); }
    }
    if (this.postRest.size > 8) for (const id of [...this.postRest.keys()]) if (!this.balls.some(b => b.id === id)) this.postRest.delete(id);
  }

  stepFlipper(f: Flipper, dt: number) {
    const s = f.side, travel = Math.abs(f.up - f.rest);
    let th = s * (f.a - f.rest);                 // 0 at rest .. travel at up
    let w = s * f.w;
    if (f.pressed && !f.dead) {
      w = Math.min(this.p.flipUpW, w + this.p.flipAlpha * dt);
      th += w * dt; if (th >= travel) { th = travel; w = 0; }
    } else {
      w = Math.max(-this.p.flipDownW, w - this.p.flipAlpha * 0.6 * dt);
      th += w * dt; if (th <= 0) { th = 0; w = 0; }
    }
    f.a = f.rest + s * th; f.w = s * w;
  }

  private hit(kind: string, id: string, b: Ball, speed: number) {
    if (!id) return;
    const key = id + ':' + b.id; const last = this.hitCool.get(key) ?? -1;
    if (this.t - last < 0.08) return;           // one switch closure per contact
    this.hitCool.set(key, this.t);
    this.events.push({ t: this.t, type: 'hit', kind, id, ball: b.id, speed, x: b.x, y: b.y });
  }

  stepBall(b: Ball, dt: number) {
    const R = this.table.ballR;
    b.px = b.x; b.py = b.y;
    // gravity, rolling resistance
    b.vy -= this.p.gravity * dt;
    const sp0 = Math.hypot(b.vx, b.vy);
    if (sp0 > 1e-6) { const k = Math.max(0, 1 - (this.p.roll * dt) / sp0 - 0.02 * dt); b.vx *= k; b.vy *= k; }
    // swept motion against static geometry
    let rem = 1;
    for (let iter = 0; iter < 5 && rem > 1e-6; iter++) {
      const dx = b.vx * dt * rem, dy = b.vy * dt * rem;
      let bt = Infinity, bnx = 0, bny = 0; let bs: Seg | null = null; let bc: Circle | null = null;
      for (const s of this.table.segs) {
        if (!s.on || s.layer !== b.layer) continue;
        const hit = toiSeg(b.x, b.y, dx, dy, s, s.r + R);
        if (hit && hit.t < bt) { bt = hit.t; bnx = hit.nx; bny = hit.ny; bs = s; bc = null; }
      }
      for (const c of this.table.circles) {
        if (!c.on || c.layer !== b.layer) continue;
        const hit = toiCircle(b.x, b.y, dx, dy, c.x, c.y, c.r + R);
        if (hit && hit.t < bt) { bt = hit.t; bnx = hit.nx; bny = hit.ny; bc = c; bs = null; }
      }
      for (const c of this.toys) {
        if (!c.on) continue;
        const hit = toiCircle(b.x, b.y, dx - c.vx * dt * rem, dy - c.vy * dt * rem, c.x, c.y, c.r + R);
        if (hit && hit.t < bt) { bt = hit.t; bnx = hit.nx; bny = hit.ny; bc = c; bs = null; }
      }
      if (bt === Infinity) { b.x += dx; b.y += dy; break; }
      b.x += dx * bt + bnx * 1e-6; b.y += dy * bt + bny * 1e-6;
      if (bs) this.respondSeg(b, bs, bnx, bny); else if (bc) this.respondCircle(b, bc, bnx, bny);
      rem *= (1 - bt);
    }
    this.depenetrate(b);
    this.flipperContacts(b);
    this.depenetrate(b);
    // speed cap
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > MAX_SPEED) { b.vx *= MAX_SPEED / sp; b.vy *= MAX_SPEED / sp; }
    if (sp > this.stats.maxSpeed) this.stats.maxSpeed = Math.min(sp, MAX_SPEED);
    // sensors: did the centre cross a sensor line this step?
    for (const s of this.table.sensors) {
      if (s.layer !== b.layer) continue;
      const d0 = (b.px - s.ax) * s.nx + (b.py - s.ay) * s.ny, d1 = (b.x - s.ax) * s.nx + (b.y - s.ay) * s.ny;
      if ((d0 < 0) === (d1 < 0)) continue;
      const tt = d0 / (d0 - d1); const cx = b.px + (b.x - b.px) * tt, cy = b.py + (b.y - b.py) * tt;
      const ex = s.bx - s.ax, ey = s.by - s.ay; const u = ((cx - s.ax) * ex + (cy - s.ay) * ey) / (ex * ex + ey * ey);
      if (u < 0 || u > 1) continue;
      this.events.push({ t: this.t, type: 'sensor', id: s.id, ball: b.id, dir: d1 > d0 ? 1 : -1 });
    }
    const L = this.table.lane; b.inLane = b.x > L.x0 && b.y < L.top;
    b.spin += sp * dt / R;
  }

  respondSeg(b: Ball, s: Seg, nx: number, ny: number) {
    const vn = b.vx * nx + b.vy * ny; if (vn >= 0) return;
    const imp = -vn;
    let e = s.e; if (imp < 0.06) e = 0;                 // resting contact: no micro-bounce
    b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
    // tangential loss on impact (spin pickup), proportional to the normal impulse
    const tvx = b.vx - (b.vx * nx + b.vy * ny) * nx, tvy = b.vy - (b.vx * nx + b.vy * ny) * ny;
    const tl = Math.hypot(tvx, tvy);
    if (tl > 1e-6) { const loss = Math.min(0.12, this.p.wallGrip * imp / tl * 0.3); b.vx -= tvx * loss; b.vy -= tvy * loss; }
    if (ny > 0.985 && Math.abs(b.vx) < 0.03) b.vx += (b.x >= (s.ax + s.bx) / 2 ? 1 : -1) * 0.04;   // never balanced on a crown or an end cap
    if (s.kind === 'sling' && imp > 0.25) { const k = this.p.slingKick * this.p.kickScale; b.vx += nx * k; b.vy += ny * k; this.hit('sling', s.id, b, imp); }
    else if (s.kind === 'target' && imp > 0.12) this.hit('target', s.id, b, imp);
    else if (s.kind === 'gate') this.hit('gate', s.id, b, imp);
    else if (imp > 0.4) this.hit('wall', s.kind, b, imp);
  }
  respondCircle(b: Ball, c: Circle, nx: number, ny: number) {
    const rvx = b.vx - c.vx, rvy = b.vy - c.vy;
    const vn = rvx * nx + rvy * ny; if (vn >= 0) return;
    const imp = -vn; let e = c.e; if (imp < 0.06 && c.kind === 'post') e = 0;
    b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
    // a ball balanced on the crown of a post never stays there: tip it off (a real ball always has some spin or wobble)
    if (ny > 0.985 && Math.abs(b.vx) < 0.03) b.vx += (b.x >= c.x ? 1 : -1) * 0.04;
    if (c.kind === 'bumper' || c.kind === 'toy') {
      // active kick: the ring fires on any switch closure, outgoing normal speed at least the kick
      const out = (b.vx - c.vx) * nx + (b.vy - c.vy) * ny;
      const want = c.kick * this.p.kickScale;
      if (out < want) { b.vx += nx * (want - out); b.vy += ny * (want - out); }
      this.hit(c.kind, c.id, b, imp);
    } else if (imp > 0.4) this.hit('post', c.id || 'post', b, imp);
  }

  depenetrate(b: Ball) {
    const R = this.table.ballR;
    for (let k = 0; k < 3; k++) {
      let moved = false;
      for (const s of this.table.segs) {
        if (!s.on || s.layer !== b.layer) continue;
        const RR = s.r + R;
        const ex = s.bx - s.ax, ey = s.by - s.ay;
        let u = ((b.x - s.ax) * ex + (b.y - s.ay) * ey) / (s.len * s.len); u = u < 0 ? 0 : u > 1 ? 1 : u;
        const qx = s.ax + ex * u, qy = s.ay + ey * u; let nx = b.x - qx, ny = b.y - qy; const d = Math.hypot(nx, ny);
        if (d >= RR) continue;
        if (s.oneWay && (b.x - s.ax) * s.nx + (b.y - s.ay) * s.ny < 0) continue;
        if (d < 1e-9) { nx = s.nx; ny = s.ny; } else { nx /= d; ny /= d; }
        if (s.oneWay) { nx = s.nx; ny = s.ny; const h = (b.x - s.ax) * s.nx + (b.y - s.ay) * s.ny; if (h >= RR) continue; b.x += nx * (RR - h + 1e-6); b.y += ny * (RR - h + 1e-6); }
        else { b.x = qx + nx * (RR + 1e-6); b.y = qy + ny * (RR + 1e-6); }
        this.respondSeg(b, s, nx, ny); moved = true; this.stats.depen++;
      }
      for (const c of this.table.circles) {
        if (!c.on || c.layer !== b.layer) continue;
        const RR = c.r + R; let nx = b.x - c.x, ny = b.y - c.y; const d = Math.hypot(nx, ny);
        if (d >= RR) continue; if (d < 1e-9) { nx = 0; ny = 1; } else { nx /= d; ny /= d; }
        b.x = c.x + nx * (RR + 1e-6); b.y = c.y + ny * (RR + 1e-6); this.respondCircle(b, c, nx, ny); moved = true; this.stats.depen++;
      }
      for (const c of this.toys) {
        if (!c.on) continue;
        const RR = c.r + R; let nx = b.x - c.x, ny = b.y - c.y; const d = Math.hypot(nx, ny);
        if (d >= RR) continue; if (d < 1e-9) { nx = 0; ny = 1; } else { nx /= d; ny /= d; }
        b.x = c.x + nx * (RR + 1e-6); b.y = c.y + ny * (RR + 1e-6); this.respondCircle(b, c, nx, ny); moved = true;
      }
      if (!moved) break;
    }
  }

  /** contact point on a flipper: closest point on the centre line, radius tapering base to tip */
  flipperContacts(b: Ball) {
    const R = this.table.ballR;
    for (const f of this.flippers) {
      const ex = Math.cos(f.a) * f.len, ey = Math.sin(f.a) * f.len;
      let u = ((b.x - f.px) * ex + (b.y - f.py) * ey) / (f.len * f.len); u = u < 0 ? 0 : u > 1 ? 1 : u;
      const rad = f.r0 + (f.r1 - f.r0) * u;
      const qx = f.px + ex * u, qy = f.py + ey * u; let nx = b.x - qx, ny = b.y - qy; const d = Math.hypot(nx, ny);
      if (d >= rad + R) continue;
      if (d < 1e-9) { nx = -Math.sin(f.a); ny = Math.cos(f.a); } else { nx /= d; ny /= d; }
      b.x = qx + nx * (rad + R + 1e-6); b.y = qy + ny * (rad + R + 1e-6);
      // surface velocity of the flipper at the contact point
      const cx = qx + nx * rad - f.px, cy = qy + ny * rad - f.py;
      const svx = -f.w * cy, svy = f.w * cx;
      const rvx = b.vx - svx, rvy = b.vy - svy; const vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        const imp = -vn; const e = imp < 0.1 ? 0 : this.p.flipE * (imp > 2 ? 1 : 0.6 + 0.2 * imp);
        b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
        // rubber grip: some of the tangential slip is lost
        const tx = -ny, ty = nx; const vt = rvx * tx + rvy * ty; const g = Math.min(Math.abs(vt), this.p.grip * imp) * Math.sign(vt);
        b.vx -= g * tx; b.vy -= g * ty;
        if (imp > 0.3) this.hit('flipper', f.side > 0 ? 'flipL' : 'flipR', b, imp);
      }
    }
  }

  ballBall() {
    const R = this.table.ballR; const bs = this.balls;
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], c = bs[j]; if (!a.live || !c.live || a.layer !== c.layer) continue;
      let nx = c.x - a.x, ny = c.y - a.y; const d = Math.hypot(nx, ny); if (d >= 2 * R || d < 1e-9) continue;
      nx /= d; ny /= d; const pen = 2 * R - d;
      a.x -= nx * pen / 2; a.y -= ny * pen / 2; c.x += nx * pen / 2; c.y += ny * pen / 2;
      const vn = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny; if (vn >= 0) continue;
      const j2 = -(1 + 0.9) * vn / 2; a.vx -= j2 * nx; a.vy -= j2 * ny; c.vx += j2 * nx; c.vy += j2 * ny;
    }
  }

  drainEvents(): SimEvent[] { const e = this.events; this.events = []; return e; }
  setGate(id: string, on: boolean) { for (const s of this.table.segs) if (s.id === id) s.on = on; }
}

/** earliest time t in [0,1] when a ball centre moving p -> p+d comes within R of the segment (approaching only) */
export function toiSeg(px: number, py: number, dx: number, dy: number, s: Seg, R: number): { t: number; nx: number; ny: number } | null {
  const h0 = (px - s.ax) * s.nx + (py - s.ay) * s.ny;
  const dn = dx * s.nx + dy * s.ny;
  if (s.oneWay && h0 < 0) return null;
  if (Math.abs(h0) >= R - 1e-9) {
    const side = h0 > 0 ? 1 : -1;
    if (dn * side < 0) {
      const t = (side * R - h0) / dn;
      if (t >= 0 && t <= 1) {
        const cx = px + dx * t, cy = py + dy * t; const u = (cx - s.ax) * s.tx + (cy - s.ay) * s.ty;
        if (u >= 0 && u <= s.len) return { t, nx: side * s.nx, ny: side * s.ny };
      } else return null;   // slab not reached this step: caps cannot be reached either
    } else return null;
  }
  if (s.oneWay) return null;
  const a = toiCircle(px, py, dx, dy, s.ax, s.ay, R), b = toiCircle(px, py, dx, dy, s.bx, s.by, R);
  if (a && (!b || a.t <= b.t)) return a; return b;
}
export function toiCircle(px: number, py: number, dx: number, dy: number, cx: number, cy: number, R: number): { t: number; nx: number; ny: number } | null {
  const mx = px - cx, my = py - cy; const c = mx * mx + my * my - R * R; if (c < 0) return null;
  const bb = mx * dx + my * dy; if (bb >= 0) return null;
  const a = dx * dx + dy * dy; if (a < 1e-18) return null;
  const disc = bb * bb - a * c; if (disc < 0) return null;
  const t = (-bb - Math.sqrt(disc)) / a; if (t < 0 || t > 1) return null;
  const hx = mx + dx * t, hy = my + dy * t; const l = Math.hypot(hx, hy);
  return { t, nx: hx / l, ny: hy / l };
}
