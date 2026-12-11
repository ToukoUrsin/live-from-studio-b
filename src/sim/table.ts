// Bumper '36 table layout, in metres on the playfield plane (x right, y up the table, y=0 at the apron).
// Real proportions: a 27 mm ball, 76 mm flippers, 0.47 m wide playfield, 6.5 degree incline.
// Pure data: no DOM, no three. The renderer and the physics both read this.

export type SegKind = 'wall' | 'rubber' | 'sling' | 'target' | 'flap' | 'gate' | 'plunger';
export interface Seg {
  ax: number; ay: number; bx: number; by: number;
  r: number;          // capsule radius of the wall itself
  e: number;          // restitution
  kind: SegKind;
  id: string;         // target / sling id, or '' for plain walls
  oneWay: boolean;    // solid only from the left-normal side
  on: boolean;        // gates can switch off
  layer: number;      // 1 = playfield, 2 = ramp (layer switch)
  // derived
  tx: number; ty: number; nx: number; ny: number; len: number;
}
export type CircleKind = 'bumper' | 'post' | 'toy';
export interface Circle { x: number; y: number; r: number; e: number; kind: CircleKind; id: string; kick: number; on: boolean; vx: number; vy: number; layer: number; }
export interface Sensor { ax: number; ay: number; bx: number; by: number; id: string; nx: number; ny: number; layer: number; }
export interface FlipperDef { px: number; py: number; len: number; r0: number; r1: number; rest: number; up: number; side: 1 | -1; }
export interface TargetDef { id: string; x: number; y: number; nx: number; ny: number; w: number; }
export interface Table {
  segs: Seg[]; circles: Circle[]; sensors: Sensor[]; flippers: FlipperDef[]; targets: TargetDef[];
  ballR: number; plungeRest: { x: number; y: number }; drainY: number;
  bounds: { x0: number; x1: number; y0: number; y1: number };
  arc: { cx: number; cy: number; r: number };
  lane: { x0: number; x1: number; top: number };
  // named points the renderer uses
  bumperIds: string[]; topLanes: { id: string; x: number; y: number }[];
  /** round 10: FOOTSTEPS star rollovers (sensor lines, nothing to collide with) and the WIND MACHINE spinner across the left orbit (w: flag width across the channel) */
  rollovers: { id: string; x: number; y: number }[]; spinner: { id: string; x: number; y: number; w: number };
}

const D = Math.PI / 180;
export const BALL_R = 0.0135;
export const INCLINE_DEG = 6.5;

function mkSeg(ax: number, ay: number, bx: number, by: number, o: Partial<Seg> = {}): Seg {
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
  const tx = dx / len, ty = dy / len;
  return { ax, ay, bx, by, r: o.r ?? 0.003, e: o.e ?? 0.35, kind: o.kind ?? 'wall', id: o.id ?? '', oneWay: o.oneWay ?? false, on: o.on ?? true, layer: o.layer ?? 1, tx, ty, nx: -ty, ny: tx, len };
}

/** layout knobs (tuning tools change these; the game uses the defaults) */
export const TABLE_OPTS = { flipLen: 0.076, tipR: 0.0075, flipPx: 0.088, restDeg: 30, upDeg: 26, sepX: 0.198, sepTop: 0.36, sepPostR: 0.005, guideX: 0.100, guideY: 0.176, bumperKick: 1.15, bumperE: 0.75, slingE: 0.6, outGuard: 0.01 };
export function buildTable(o = TABLE_OPTS): Table {
  const segs: Seg[] = [], circles: Circle[] = [], sensors: Sensor[] = [], targets: TargetDef[] = [];
  const S = (ax: number, ay: number, bx: number, by: number, o: Partial<Seg> = {}) => { const s = mkSeg(ax, ay, bx, by, o); segs.push(s); return s; };
  const post = (x: number, y: number, r = 0.006, e = 0.55, id = '') => { circles.push({ x, y, r, e, kind: 'post', id, kick: 0, on: true, vx: 0, vy: 0, layer: 1 }); };
  const sensor = (ax: number, ay: number, bx: number, by: number, id: string) => { const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy); sensors.push({ ax, ay, bx, by, id, nx: -dy / l, ny: dx / l, layer: 1 }); };
  const poly = (pts: number[][], o: Partial<Seg> = {}) => { for (let i = 0; i < pts.length - 1; i++) S(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], o); };

  const XL = -0.235, XR = 0.235, XO = 0.272; // left wall, plunger inner wall, plunger outer wall
  const arc = { cx: (XL + XO) / 2, cy: 0.80, r: (XO - XL) / 2 };
  // outer contour: left wall, top arc, plunger outer wall
  S(XL, -0.06, XL, arc.cy);
  const N = 40; const arcPts: number[][] = [];
  for (let i = 0; i <= N; i++) { const a = Math.PI - Math.PI * i / N; arcPts.push([arc.cx + arc.r * Math.cos(a), arc.cy + arc.r * Math.sin(a)]); }
  poly(arcPts);
  S(XO, arc.cy, XO, -0.06);
  // plunger lane inner wall and its exit flap (one-way: a ball coming round the arc is turned onto the playfield)
  const laneTop = 0.76;
  S(XR, 0.0, XR, laneTop, { r: 0.004 });
  S(XR, laneTop, XO, 0.80, { kind: 'flap', oneWay: true, e: 0.3, r: 0.002 });
  // plunger tip the ball rests on
  S(XR, 0.028, XO, 0.028, { kind: 'plunger', e: 0.1 });
  sensor(XR, 0.70, XO, 0.70, 'laneExit');

  // left orbit: an inner wall makes a channel from y=0.60 up into the arc
  const XLI = -0.193;
  const innerR = arc.r - (XLI - XL);
  const inner: number[][] = [[XLI, 0.60], [XLI, arc.cy]];
  for (let i = 1; i <= 8; i++) { const a = Math.PI - (Math.PI * 0.30) * i / 8; inner.push([arc.cx + innerR * Math.cos(a), arc.cy + innerR * Math.sin(a)]); }
  poly(inner, { r: 0.004 });
  post(XLI, 0.60, 0.007, 0.6);
  post(inner[inner.length - 1][0], inner[inner.length - 1][1], 0.006, 0.5);
  sensor(XL, 0.64, XLI, 0.64, 'orbitL');
  // the WIND MACHINE spinner across the orbit channel (round 10: every launch comes down this channel)
  const spinner = { id: 'spin', x: (XL + XLI) / 2, y: 0.70, w: XLI - XL };
  sensor(XL, spinner.y, XLI, spinner.y, 'spin');

  // right gallop lane: channel between a guide at x=0.193 and the plunger wall, closed at the top by the horse gate
  const XG = 0.193;
  S(XG, 0.58, XG, 0.74, { r: 0.004 });
  post(XG, 0.58, 0.007, 0.6); post(XG, 0.74, 0.006, 0.5);
  S(XR, 0.765, XG, 0.74, { kind: 'gate', id: 'gallopGate', e: 0.45, r: 0.004 });
  sensor(XG, 0.62, XR, 0.62, 'gallop');

  // top lanes A I R (spell ON AIR)
  const topLanes: { id: string; x: number; y: number }[] = [];
  const lx = [-0.105, -0.045, 0.015, 0.075];
  for (const x of lx) { S(x + 0.0, 0.905, x + 0.0, 0.955, { r: 0.004, kind: 'rubber', e: 0.5 }); post(x, 0.955, 0.0045, 0.5); post(x, 0.905, 0.0045, 0.5); }
  ['A', 'I', 'R'].forEach((id, i) => { const x = (lx[i] + lx[i + 1]) / 2; topLanes.push({ id: 'lane' + id, x, y: 0.93 }); sensor(lx[i], 0.93, lx[i + 1], 0.93, 'lane' + id); });

  // pop bumpers (the three pencil props of the show)
  const bumper = (id: string, x: number, y: number) => circles.push({ x, y, r: 0.026, e: o.bumperE, kind: 'bumper', id, kick: o.bumperKick, on: true, vx: 0, vy: 0, layer: 1 });
  bumper('bumperL', -0.06, 0.80); bumper('bumperR', 0.075, 0.80); bumper('bumperB', 0.008, 0.71);

  // lower playfield: one side, mirrored
  const flippers: FlipperDef[] = [];
  for (const sd of [-1, 1] as const) {
    const m = (x: number) => sd * x;
    const xw = sd < 0 ? XL : XR;
    // outlane / inlane separator: post on top, straight down, then a guide to the flipper
    const sepX = m(o.sepX);   // tuned with tools/sweep.mjs: 0.198 doubles ball life; 0.201 and up wedge a ball on the post (stuck-scan)
    const sep = [[sepX, o.sepTop], [sepX, 0.25], [m(o.guideX), o.guideY]];   // the guide's end sets where a cradled ball rests on the raised flipper
    poly(sep, { r: 0.004 });
    post(sepX, o.sepTop, o.sepPostR, 0.6);
    // outlane guard: a post over the outlane mouth (tuned with tools/show-sim.mjs: 0.01 lifts the clean bot's ball life from 19.5 s to 26.5 s)
    if (o.outGuard) post(m(0.235 - o.outGuard), 0.40, 0.006, 0.6);
    // slingshot triangle: kicker face looks at the centre
    const A = [m(0.150), 0.37], B = [m(0.150), 0.275], C = [m(0.108), 0.245];
    if (sd < 0) { S(A[0], A[1], C[0], C[1], { kind: 'sling', id: 'slingL', e: o.slingE, r: 0.005 }); }
    else { S(C[0], C[1], A[0], A[1], { kind: 'sling', id: 'slingR', e: o.slingE, r: 0.005 }); }
    S(A[0], A[1], B[0], B[1], { r: 0.005, kind: 'rubber', e: 0.5 });
    S(B[0], B[1], C[0], C[1], { r: 0.005, kind: 'rubber', e: 0.5 });
    post(A[0], A[1], 0.006, 0.55); post(B[0], B[1], 0.006, 0.5); post(C[0], C[1], 0.006, 0.5);
    // outlane bottom: the wall bends in under the apron
    S(xw, 0.06, m(0.13), -0.05, { r: 0.003 });
    sensor(xw, 0.20, sepX, 0.20, sd < 0 ? 'outL' : 'outR');
    sensor(sepX, 0.30, m(0.150), 0.30, sd < 0 ? 'inL' : 'inR');
    flippers.push({ px: m(o.flipPx), py: 0.15, len: o.flipLen, r0: 0.0125, r1: o.tipR, rest: sd < 0 ? -o.restDeg * D : Math.PI + o.restDeg * D, up: sd < 0 ? o.upDeg * D : Math.PI - o.upDeg * D, side: sd < 0 ? 1 : -1 });
  }
  // FOOTSTEPS: one star rollover a side above the slingshot, between its top post (±0.150, 0.37) and the separator post (±0.198, 0.36),
  // where the ball rolls quiet the most (tools/show-sim.mjs HEAT=1, look-notes round 10b)
  const rollovers = [-1, 1].map(sd => ({ id: sd < 0 ? 'stepL' : 'stepR', x: sd * 0.174, y: 0.400 }));
  for (const r of rollovers) sensor(r.x - 0.022, r.y, r.x + 0.022, r.y, r.id);
  // the bottom between the flippers drains; a short apron lip keeps the drain visible
  // the up-post: a centre post between the flipper tips that rises for a while (new ball, clean cues); down, the centre drains
  post(0, 0.106, 0.006, 0.5, 'upPost'); circles[circles.length - 1].on = false;
  // stand-up targets: id, centre, facing normal, width
  const T = (id: string, x: number, y: number, ang: number, w = 0.03) => {
    const nx = Math.cos(ang * D), ny = Math.sin(ang * D);
    const tx = -ny, ty = nx; // along the face
    const ax = x - tx * w / 2, ay = y - ty * w / 2, bx = x + tx * w / 2, by = y + ty * w / 2;
    // face segment oriented so its left normal is (nx,ny)
    const s = mkSeg(bx, by, ax, ay, { kind: 'target', id, e: 0.3, r: 0.004 });
    if (s.nx * nx + s.ny * ny < 0) { segs.push(mkSeg(ax, ay, bx, by, { kind: 'target', id, e: 0.3, r: 0.004 })); } else segs.push(s);
    targets.push({ id, x, y, nx, ny, w });
  };
  // left wall bank (the car), facing right
  T('t_motor', XL + 0.006, 0.43, 0); T('t_motor_up', XL + 0.006, 0.475, 0); T('t_motor_stop', XL + 0.006, 0.52, 0);
  // right wall bank (the doors), facing left
  T('t_door_open', XR - 0.006, 0.43, 180); T('t_door_slam', XR - 0.006, 0.475, 180); T('t_knock', XR - 0.006, 0.52, 180);
  // gallop guide face (horn, siren), facing left
  T('t_horn', XG - 0.006, 0.63, 180); T('t_siren', XG - 0.006, 0.69, 180);
  // orbit wall face (thunder), facing right
  T('t_thunder', XLI + 0.006, 0.72, 0);
  // centre: brakes straight up the middle, cow bell and hooves flanking
  T('t_squeal', 0.0, 0.50, -90, 0.032);
  // a roof behind the centre target, so a ball falling on its back rolls off instead of resting on a flat top
  S(-0.017, 0.503, 0, 0.519, { r: 0.003 }); S(0, 0.519, 0.017, 0.503, { r: 0.003 });
  T('t_cowbell', -0.095, 0.585, -60); T('t_coconuts', 0.10, 0.585, -120);

  return {
    segs, circles, sensors, flippers, targets, ballR: BALL_R,
    plungeRest: { x: (XR + XO) / 2, y: 0.028 + 0.003 + BALL_R + 0.0002 }, drainY: -0.03,
    bounds: { x0: XL, x1: XO, y0: -0.06, y1: arc.cy + arc.r },
    arc, lane: { x0: XR, x1: XO, top: laneTop },
    bumperIds: ['bumperL', 'bumperR', 'bumperB'], topLanes, rollovers, spinner,
  };
}
