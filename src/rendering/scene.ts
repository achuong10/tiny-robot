import "pixi.js/unsafe-eval"; // the app CSP has no 'unsafe-eval'
import { Application, Container, FillGradient, Graphics, Matrix, Sprite, Text, Texture } from "pixi.js";
import { gateOpen } from "../domain/world.ts";
import type { World } from "../domain/world.ts";
import { TILE, depth, poseAt, project, restPose, stepBetween, timing } from "./motion.ts";
import type { Facing, Point, Pose, Step } from "./motion.ts";

// The isometric room. All art is original vector drawing in this file. Pixi
// owns the animation loop; React only hands over committed worlds, the mood
// and options at interaction/action boundaries.

export type Mood = "idle" | "waiting" | "questioning" | "success" | "blocked";
type Eyes = Mood | "carrying";

const WALL = 0.42, LIP = 0.22, SLAB = 34, CUBE = 0.5, LIP_H = 6, BOT = 1.3;
const FONT = "\"Segoe UI\", system-ui, sans-serif";
const C = {
  grout: 0xcdb592, tile: 0xe9d8ba, slabLeft: 0xdcc39c, slabRight: 0xc6a97f, joint: 0x9c7f58,
  wallTop: 0xf1e3c9, wallLeft: 0xe4cea9, wallRight: 0xd1b68c,
  leaves: [0x5b9140, 0x74aa4b, 0x8cc15a, 0x4b7832] as const,
  white: 0xfbfaf6, outline: 0xc5c1b7, metal: 0x7c828a, dark: 0x3a4047, eye: 0x93f3fa, ink: 0x203c32,
};
type Faces = Readonly<{ top: number; left: number; right: number }>;
const CUBE_ART: Readonly<Record<string, Faces & { letter: string }>> = {
  "cube-a": { top: 0xf25a52, left: 0xdc3b36, right: 0xb52b29, letter: "A" },
  "cube-b": { top: 0x5592f2, left: 0x3070de, right: 0x2457b5, letter: "B" },
  "cube-c": { top: 0xe6b83d, left: 0xb88b21, right: 0x92701a, letter: "C" },
  "cube-d": { top: 0x67b78b, left: 0x348761, right: 0x246949, letter: "D" },
};
const OTHER_CUBE = { top: 0xd8d4cc, left: 0xbdb8ae, right: 0xa29d93, letter: "?" };

const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const mix = (a: number, b: number, t: number): number => {
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s;
  return ch(16) | ch(8) | ch(0);
};
const shade = (c: number, k: number): number => k >= 0 ? mix(c, 0xffffff, k) : mix(c, 0x000000, -k);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const ease = (t: number): number => t * t * (3 - 2 * t);
const flat = (pts: readonly Point[]): number[] => pts.flatMap(p => [p.x, p.y]);
const grad = (stops: readonly (readonly [number, number])[], horizontal: boolean): FillGradient => new FillGradient({
  type: "linear", start: { x: 0, y: 0 }, end: horizontal ? { x: 1, y: 0 } : { x: 0, y: 1 },
  colorStops: stops.map(([offset, color]) => ({ offset, color })), textureSpace: "local" });

function path(g: Graphics, pts: readonly Point[]): Graphics {
  const [first, ...rest] = pts;
  if (first) { g.moveTo(first.x, first.y); for (const p of rest) g.lineTo(p.x, p.y); }
  return g;
}

// Iso box: top face and the two faces the camera sees (+y lower-left, +x lower-right).
function box(g: Graphics, u0: number, v0: number, u1: number, v1: number, z0: number, z1: number, c: Faces, edge = true): void {
  const P = project;
  g.poly(flat([P(u0, v1, z1), P(u1, v1, z1), P(u1, v1, z0), P(u0, v1, z0)])).fill(c.left);
  g.poly(flat([P(u1, v0, z1), P(u1, v1, z1), P(u1, v1, z0), P(u1, v0, z0)])).fill(c.right);
  g.poly(flat([P(u0, v0, z1), P(u1, v0, z1), P(u1, v1, z1), P(u0, v1, z1)])).fill(c.top);
  if (!edge) return;
  path(g, [P(u0, v1, z1), P(u1, v1, z1), P(u1, v0, z1)]).stroke({ width: 1.4, color: shade(c.top, 0.5), alpha: 0.8, join: "round" });
  path(g, [P(u1, v1, z1), P(u1, v1, z0)]).stroke({ width: 1, color: shade(c.right, -0.12), alpha: 0.5 });
}

function leaf(g: Graphics, x: number, y: number, angle: number, len: number, wid: number, color: number): void {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const tx = x + dx * len, ty = y + dy * len, mx = (x + tx) / 2, my = (y + ty) / 2;
  g.moveTo(x, y).quadraticCurveTo(mx - dy * wid, my + dx * wid, tx, ty)
    .quadraticCurveTo(mx + dy * wid, my - dx * wid, x, y).fill(color);
}
function tuft(g: Graphics, x: number, y: number, size: number, rand: () => number): void {
  const n = 5 + Math.floor(rand() * 4);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * (0.12 + 0.76 * (i + rand() * 0.6) / n);
    leaf(g, x + (rand() - 0.5) * size, y, a, size * (0.7 + rand() * 0.5), size * 0.26, C.leaves[Math.floor(rand() * 4)] ?? C.leaves[0]);
  }
}
function vine(g: Graphics, x: number, y: number, length: number, rand: () => number): void {
  g.moveTo(x, y).bezierCurveTo(x + 3, y + length * 0.3, x - 3, y + length * 0.6, x + 1, y + length).stroke({ width: 1.2, color: 0x4b7832, alpha: 0.7 });
  for (let d = 2; d < length; d += 4 + rand() * 3) {
    const side = Math.floor(d / 5) % 2 ? 1 : -1;
    leaf(g, x + Math.sin(d / 6) * 2, y + d, Math.PI / 2 + side * (0.9 + rand() * 0.5), 6 + rand() * 4, 2.6, C.leaves[Math.floor(rand() * 4)] ?? C.leaves[0]);
  }
}

function softShadowTexture(): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(70, 52, 30, 0.5)"); g.addColorStop(0.55, "rgba(70, 52, 30, 0.22)"); g.addColorStop(1, "rgba(70, 52, 30, 0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  }
  return Texture.from(canvas);
}

function drawRoom(size: number): { base: Container; walls: Container; front: Container } {
  const rand = rng(7);
  const N = size, P = project;

  // Raised stone slab with block joints on its two visible faces.
  const slab = new Graphics();
  box(slab, -WALL, -WALL, N + LIP, N + LIP, -SLAB, 0, { top: C.grout, left: C.slabLeft, right: C.slabRight }, false);
  for (const [course, offset] of [[0, 0.62], [1, 0.12]] as const) {
    const z0 = -course * SLAB / 2, z1 = z0 - SLAB / 2;
    path(slab, [P(-WALL, N + LIP, z1), P(N + LIP, N + LIP, z1)]).stroke({ width: 1, color: C.joint, alpha: 0.35 });
    path(slab, [P(N + LIP, -WALL, z1), P(N + LIP, N + LIP, z1)]).stroke({ width: 1, color: C.joint, alpha: 0.35 });
    for (let s = -WALL + offset; s < N + LIP - 0.2; s += 1.05) {
      path(slab, [P(s, N + LIP, z0), P(s, N + LIP, z1)]).stroke({ width: 1, color: C.joint, alpha: 0.32 });
      path(slab, [P(N + LIP, s, z0), P(N + LIP, s, z1)]).stroke({ width: 1, color: C.joint, alpha: 0.32 });
    }
  }
  path(slab, [P(-WALL, N + LIP, -SLAB), P(N + LIP, N + LIP, -SLAB), P(N + LIP, -WALL, -SLAB)]).stroke({ width: 2, color: shade(C.slabRight, -0.25), alpha: 0.35 });
  for (const [u, v, len] of [[1.3, N + LIP, 22], [3.9, N + LIP, 14], [N + LIP, 2.4, 20], [N + LIP, 4.9, 15]] as const) {
    const p = P(u, v, 0); vine(slab, p.x, p.y, len, rand);
  }

  // Floor tiles: slight tone variation, bevelled edges, faint speckle.
  const floor = new Graphics();
  for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) {
    const g = 0.035, base = shade(C.tile, (rand() - 0.5) * 0.09);
    const a = P(u + g, v + g), b = P(u + 1 - g, v + g), c = P(u + 1 - g, v + 1 - g), d = P(u + g, v + 1 - g);
    floor.poly(flat([a, b, c, d])).fill(base);
    path(floor, [d, a, b]).stroke({ width: 1.6, color: shade(base, 0.45), alpha: 0.9, join: "round" });
    path(floor, [b, c, d]).stroke({ width: 1.2, color: shade(base, -0.13), alpha: 0.7, join: "round" });
    for (let i = 0; i < 3; i++) {
      const s = P(u + 0.15 + rand() * 0.7, v + 0.15 + rand() * 0.7);
      floor.circle(s.x, s.y, 0.8 + rand()).fill({ color: shade(base, -0.25), alpha: 0.18 });
    }
  }
  // Ambient occlusion where the floor meets the back walls.
  for (let i = 0; i < 8; i++) {
    const w0 = i * 0.045, w1 = w0 + 0.045, alpha = 0.11 * (1 - i / 8);
    floor.poly(flat([P(w0, 0), P(w1, 0), P(w1, N), P(w0, N)])).fill({ color: 0x6b5233, alpha });
    floor.poly(flat([P(0, w0), P(N, w0), P(N, w1), P(0, w1)])).fill({ color: 0x6b5233, alpha });
  }

  // Back walls: blocks of varied height, two courses, staggered joints.
  const walls = new Graphics();
  type Block = { u0: number; v0: number; u1: number; v1: number; h: number; along: "u" | "v" };
  const blocks: Block[] = [{ u0: -WALL, v0: -WALL, u1: 0, v1: 0, h: 134, along: "v" }];
  const left = [[1.0, 96], [1.2, 82], [0.5, 116], [1.3, 86], [0.9, 92], [0.82, 72], [0.5, 62]] as const;
  const right = [[0.9, 94], [1.1, 106], [1.2, 82], [0.5, 120], [1.0, 88], [1.0, 76], [0.52, 64]] as const;
  let at = 0;
  for (const [len, h] of left) { blocks.push({ u0: -WALL, v0: at, u1: 0, v1: at + len, h, along: "v" }); at += len; }
  if (N > 6) while (at < N + LIP) { const end = Math.min(N + LIP, at + 0.9); blocks.push({ u0: -WALL, v0: at, u1: 0, v1: end, h: 76 + 10 * (blocks.length % 2), along: "v" }); at = end; }
  at = 0;
  for (const [len, h] of right) { blocks.push({ u0: at, v0: -WALL, u1: at + len, v1: 0, h, along: "u" }); at += len; }
  if (N > 6) while (at < N + LIP) { const end = Math.min(N + LIP, at + 0.9); blocks.push({ u0: at, v0: -WALL, u1: end, v1: 0, h: 74 + 12 * (blocks.length % 2), along: "u" }); at = end; }
  // Height of the wall top at a point along the left (u < 0) or right (v < 0) wall.
  const top = (u: number, v: number): number => blocks.find(k => u >= k.u0 && u <= k.u1 && v >= k.v0 && v <= k.v1)?.h ?? 0;
  blocks.sort((a, b) => (a.u0 + a.u1 + a.v0 + a.v1) - (b.u0 + b.u1 + b.v0 + b.v1));
  for (const k of blocks) {
    const tone = (rand() - 0.5) * 0.06;
    box(walls, k.u0, k.v0, k.u1, k.v1, 0, k.h, { top: shade(C.wallTop, tone), left: shade(C.wallLeft, tone), right: shade(C.wallRight, tone) });
    const mid = k.h * (0.46 + rand() * 0.08), joint = { width: 1, color: C.joint, alpha: 0.32 };
    if (k.along === "v") { // inner face is the +x face at u = 0
      const m = lerp(k.v0, k.v1, 0.35 + rand() * 0.3);
      path(walls, [P(0, k.v0, mid), P(0, k.v1, mid)]).stroke(joint);
      path(walls, [P(0, m, mid), P(0, m, k.h)]).stroke(joint);
      path(walls, [P(0, k.v0, 0), P(0, k.v0, k.h)]).stroke({ ...joint, alpha: 0.45 });
    } else { // inner face is the +y face at v = 0
      const m = lerp(k.u0, k.u1, 0.35 + rand() * 0.3);
      path(walls, [P(k.u0, 0, mid), P(k.u1, 0, mid)]).stroke(joint);
      path(walls, [P(m, 0, mid), P(m, 0, k.h)]).stroke(joint);
      path(walls, [P(k.u0, 0, 0), P(k.u0, 0, k.h)]).stroke({ ...joint, alpha: 0.45 });
    }
  }
  // Loose stones on wall tops.
  const stone = { top: 0xeee0c5, left: 0xdcc6a0, right: 0xc8ad84 };
  box(walls, -0.33, 3.5, -0.1, 3.73, top(-0.2, 3.6), top(-0.2, 3.6) + 13, stone);
  box(walls, 4.25, -0.32, 4.48, -0.09, top(4.3, -0.2), top(4.3, -0.2) + 12, stone);

  // Greenery: potted plant, vines down the inner faces, tufts at the bases.
  const green = new Graphics();
  const pot = P(-0.21, 0.45, top(-0.21, 0.45));
  green.poly([pot.x - 12, pot.y - 15, pot.x + 12, pot.y - 15, pot.x + 8.5, pot.y, pot.x - 8.5, pot.y]).fill(0xc8704a);
  green.poly([pot.x + 1, pot.y - 15, pot.x + 12, pot.y - 15, pot.x + 8.5, pot.y, pot.x + 1, pot.y]).fill(0xae5d3b);
  green.roundRect(pot.x - 13.5, pot.y - 18.5, 27, 5, 2.5).fill(0xdc8b5f);
  for (let i = 0; i < 13; i++)
    leaf(green, pot.x + (rand() - 0.5) * 6, pot.y - 17, -Math.PI * (0.04 + 0.92 * i / 12), 17 + rand() * 10, 5.5 + rand() * 2, C.leaves[i % 4] ?? C.leaves[0]);
  // Vines hang from the top edge of the inner faces (u = 0 or v = 0).
  for (const [u, v, len] of [[0, 1.6, 44], [0, 2.45, 30], [0, 4.4, 50], [0, 5.3, 26], [1.5, 0, 36], [2.6, 0, 52], [3.45, 0, 28], [5.2, 0, 44]] as const) {
    const p = P(u, v, top(u === 0 ? -0.01 : u, v === 0 ? -0.01 : v)); vine(green, p.x, p.y, len, rand);
  }
  for (const [u, v, s] of [[0.04, 1.2, 14], [0.04, 3.1, 11], [0.04, 5.6, 13], [2.2, 0.04, 13], [4.3, 0.04, 11], [5.7, 0.04, 14]] as const) {
    const p = P(u, v); tuft(green, p.x, p.y, s, rand); tuft(green, p.x + 6, p.y + 2, s * 0.7, rand);
  }
  for (const [u, v, s] of [[-0.2, 1.7, 12], [-0.22, 3.0, 11], [-0.2, 5.2, 13], [1.5, -0.2, 12], [3.9, -0.22, 13], [5.4, -0.2, 11]] as const) {
    const p = P(u, v, top(u, v)); tuft(green, p.x, p.y, s, rand);
  }

  // Front lip and corner bushes: foreground occluders drawn over actors.
  const lip = new Graphics();
  const lipFaces = { top: 0xeadbbf, left: 0xdcc39c, right: 0xc9ad84 };
  const pieces: [number, number, number, number][] = [];
  for (let u = 0; u < N + LIP - 0.01; u += 1.04) pieces.push([u, N, Math.min(u + 1.0, N + LIP), N + LIP]);
  for (let v = 0; v < N - 0.01; v += 1.04) pieces.push([N, v, N + LIP, Math.min(v + 1.0, N)]);
  pieces.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]));
  for (const [u0, v0, u1, v1] of pieces) box(lip, u0, v0, u1, v1, 0, LIP_H, lipFaces);
  const bush = new Graphics();
  for (const [u, v, s] of [[N + 0.11, N + 0.1, 15], [0.3, N + 0.1, 10], [N + 0.1, 0.35, 10]] as const) {
    const p = P(u, v, LIP_H); tuft(bush, p.x, p.y + 2, s, rand); tuft(bush, p.x + 4, p.y + 3, s * 0.8, rand);
  }

  const base = new Container(), wallLayer = new Container(), front = new Container();
  base.addChild(slab, floor); wallLayer.addChild(walls, green); front.addChild(lip, bush);
  return { base, walls: wallLayer, front };
}

// A flat decal on the floor: children draw in a 100 x 100 square mapped onto cell (u, v).
function floorDecal(u: number, v: number, z: number): { root: Container; art: Container } {
  const root = new Container(), art = new Container(), o = project(u, v, z);
  root.setFromMatrix(new Matrix(TILE.w / 2, TILE.h / 2, -TILE.w / 2, TILE.h / 2, o.x, o.y));
  art.scale.set(0.01);
  root.addChild(art);
  return { root, art };
}

// Clip a convex polygon to an axis-aligned rectangle (Sutherland-Hodgman).
function clip(poly: readonly Point[], x0: number, y0: number, x1: number, y1: number): Point[] {
  let out: Point[] = [...poly];
  const edges: [(p: Point) => boolean, (a: Point, b: Point) => Point][] = [
    [p => p.x >= x0, (a, b) => ({ x: x0, y: a.y + (b.y - a.y) * (x0 - a.x) / (b.x - a.x) })],
    [p => p.x <= x1, (a, b) => ({ x: x1, y: a.y + (b.y - a.y) * (x1 - a.x) / (b.x - a.x) })],
    [p => p.y >= y0, (a, b) => ({ x: a.x + (b.x - a.x) * (y0 - a.y) / (b.y - a.y), y: y0 })],
    [p => p.y <= y1, (a, b) => ({ x: a.x + (b.x - a.x) * (y1 - a.y) / (b.y - a.y), y: y1 })],
  ];
  for (const [inside, cut] of edges) {
    const input = out; out = [];
    input.forEach((p, i) => {
      const prev = input[(i + input.length - 1) % input.length];
      if (!prev) return;
      if (inside(p)) { if (!inside(prev)) out.push(cut(prev, p)); out.push(p); }
      else if (inside(prev)) out.push(cut(prev, p));
    });
  }
  return out;
}

function drawDock(cell: Point): { root: Container; pulse: Container } {
  const root = new Container();
  const base = new Graphics();
  box(base, cell.x + 0.06, cell.y + 0.06, cell.x + 0.94, cell.y + 0.94, 0, 3, { top: 0x2d343a, left: 0x4a535b, right: 0x353d44 }, false);
  const decal = floorDecal(cell.x, cell.y, 3);
  const g = new Graphics();
  g.roundRect(8, 8, 84, 84, 7).fill(0xf2c230);
  for (let k = -100; k < 200; k += 14) {
    const stripe = [{ x: k, y: 0 }, { x: k + 7, y: 0 }, { x: k + 7 - 100, y: 100 }, { x: k - 100, y: 100 }];
    for (const [x0, y0, x1, y1] of [[8, 8, 92, 21], [8, 79, 92, 92], [8, 21, 21, 79], [79, 21, 92, 79]] as const) {
      const part = clip(stripe, x0, y0, x1, y1);
      if (part.length > 2) g.poly(flat(part)).fill(0x262a2e);
    }
  }
  g.roundRect(8, 8, 84, 84, 7).stroke({ width: 2.5, color: 0x262a2e });
  g.roundRect(22, 22, 56, 56, 7).fill(0x46525c).stroke({ width: 2, color: 0x2e373e });
  // Robot glyph painted on the plate.
  g.moveTo(50, 40).lineTo(50, 33).stroke({ width: 2.5, color: 0xd3d9de }); g.circle(50, 32, 3).fill(0xd3d9de);
  g.circle(34.5, 51, 3.4).fill(0xd3d9de); g.circle(65.5, 51, 3.4).fill(0xd3d9de);
  g.roundRect(36, 39, 28, 23, 8).fill(0xd3d9de);
  g.roundRect(42, 46, 5.5, 8, 2.7).fill(0x46525c); g.roundRect(52.5, 46, 5.5, 8, 2.7).fill(0x46525c);
  decal.art.addChild(g);
  const pulseDecal = floorDecal(cell.x, cell.y, 3.5);
  const ring = new Graphics().roundRect(-46, -46, 92, 92, 10).stroke({ width: 4, color: 0xfff1b0 });
  ring.position.set(50, 50);
  pulseDecal.art.addChild(ring);
  pulseDecal.root.visible = false;
  root.addChild(base, decal.root, pulseDecal.root);
  return { root, pulse: pulseDecal.root };
}

// Marked floor cells: flat painted stripes on the tiles, with no height, so
// a marking never reads as a wall. Stripes stay continuous between cells.
function drawZone(cells: readonly Point[]): Container {
  const root = new Container();
  for (const cell of cells) {
    const decal = floorDecal(cell.x, cell.y, 0.5), g = new Graphics();
    g.roundRect(5, 5, 90, 90, 6).fill({ color: 0xa9bad4, alpha: 0.5 });
    for (let k = -100; k < 200; k += 20) {
      const part = clip([{ x: k, y: 0 }, { x: k + 9, y: 0 }, { x: k + 9 - 100, y: 100 }, { x: k - 100, y: 100 }], 5, 5, 95, 95);
      if (part.length > 2) g.poly(flat(part)).fill({ color: 0x46638f, alpha: 0.62 });
    }
    g.roundRect(5, 5, 90, 90, 6).stroke({ width: 2.5, color: 0x46638f, alpha: 0.8 });
    decal.art.addChild(g);
    root.addChild(decal.root);
  }
  return root;
}

function badge(text: string): Container {
  const root = new Container();
  const label = new Text({ text, style: { fontFamily: FONT, fontSize: 13, fontWeight: "700", fill: C.ink }, resolution: 3 });
  label.anchor.set(0.5); label.position.set(0, -9);
  const w = Math.max(20, label.width + 14);
  root.addChild(new Graphics().roundRect(-w / 2, -19, w, 20, 10).fill(0xfffcf6).stroke({ width: 1.5, color: 0xcfc4b1 }), label);
  return root;
}

function drawCube(id: string, heavy = false): Container {
  const art = CUBE_ART[id] ?? OTHER_CUBE, s = CUBE / 2, h = CUBE * TILE.v * 0.92;
  const root = new Container(), g = new Graphics();
  box(g, -s, -s, s, s, 0, h, art);
  const t = [project(-s, -s, h), project(s, -s, h), project(s, s, h), project(-s, s, h)];
  const inset = t.map(p => ({ x: p.x * 0.7, y: (p.y + h) * 0.7 - h }));
  g.poly(flat(inset)).fill({ color: 0xffffff, alpha: 0.12 });
  path(g, [project(-s, s, 0), project(s, s, 0), project(s, -s, 0)]).stroke({ width: 1, color: shade(art.right, -0.3), alpha: 0.5 });
  // Letter decal on the camera-facing +y face so identity never relies on colour.
  const faceO = project(-s, s, h), faceArt = new Container(), face = new Container();
  face.setFromMatrix(new Matrix(CUBE * TILE.w / 2, CUBE * TILE.h / 2, 0, h, faceO.x, faceO.y));
  faceArt.scale.set(0.01);
  const letter = new Text({ text: art.letter, style: { fontFamily: FONT, fontSize: 70, fontWeight: "800", fill: 0xffffff }, resolution: 2 });
  letter.anchor.set(0.5); letter.position.set(50, 54); letter.alpha = 0.94;
  faceArt.addChild(letter); face.addChild(faceArt);
  root.addChild(g, face);
  if (heavy) {
    const mark = badge("2E"); mark.position.set(0, -h - 3); root.addChild(mark);
  }
  return root;
}

type View = { root: Container; head: Container; eyes: Graphics | null; near: Graphics; far: Graphics; rest: readonly [number, number]; carry: readonly [number, number] };
const HEAD_TOP = -84 * BOT;

function arm(): Graphics {
  const g = new Graphics();
  g.roundRect(-3.6, -1, 7.2, 15, 3.6).fill(0xeceae5).stroke({ width: 1, color: C.outline });
  g.circle(0, 16, 3.9).fill(C.metal);
  return g;
}
function robotView(front: boolean): View {
  const root = new Container();
  const wheels = new Graphics();
  wheels.roundRect(-16, -11, 32, 11, 5.5).fill(C.dark);
  wheels.circle(-8.5, -5.5, 2.6).fill(0x6c737c); wheels.circle(8.5, -5.5, 2.6).fill(0x6c737c);
  const far = arm(), near = arm();
  far.position.set(front ? 13.5 : -13.5, -34); near.position.set(front ? -14 : 14, -34);
  const body = new Graphics();
  body.roundRect(-15.5, -41, 31, 32, 13).fill(grad([[0, 0xffffff], [0.55, 0xf5f4f0], [1, 0xd8d6cf]], true)).stroke({ width: 1.2, color: C.outline });
  if (front) body.circle(-5, -27, 2.4).fill({ color: C.eye, alpha: 0.9 });
  else {
    body.roundRect(-2, -36, 13, 19, 4).fill(0xe4e2dc).stroke({ width: 1, color: 0xcdc9c1 });
    path(body, [{ x: 1, y: -30 }, { x: 8, y: -30 }]).stroke({ width: 1, color: 0xbab6ad });
    path(body, [{ x: 1, y: -26 }, { x: 8, y: -26 }]).stroke({ width: 1, color: 0xbab6ad });
  }
  const neck = new Graphics().roundRect(-6, -46, 12, 7, 3).fill(0x858b92);
  const head = new Container();
  head.position.set(0, -43);
  const hg = new Graphics();
  const ear = (x: number) => { hg.ellipse(x, -20, 5.5, 9).fill(0xb5b9bf); hg.ellipse(x + Math.sign(x), -20, 2.8, 5.2).fill(0x8b9096); };
  if (front) ear(26);
  else ear(-26);
  hg.roundRect(-26.5, -41, 53, 41, 18).fill(grad([[0, 0xffffff], [0.6, 0xf6f5f1], [1, 0xdad8d1]], true)).stroke({ width: 1.2, color: C.outline });
  let eyes: Graphics | null = null;
  if (front) {
    hg.roundRect(-24.5, -35, 38, 28, 11).fill(grad([[0, 0x2d3b46], [1, 0x121a21]], false));
    hg.roundRect(-20, -32.5, 15, 3.6, 1.8).fill({ color: 0xffffff, alpha: 0.16 });
    eyes = new Graphics(); eyes.position.set(-5.5, -21);
  } else {
    ear(24.5);
    hg.moveTo(-4, -40).quadraticCurveTo(-12, -20, -4, -1).stroke({ width: 1.2, color: 0xd2cec5 });
  }
  head.addChild(hg);
  if (eyes) head.addChild(eyes);
  root.addChild(wheels, far, body, neck, near, head);
  root.scale.set(BOT);
  return front
    ? { root, head, eyes, near, far, rest: [0.3, -0.3], carry: [1.2, 0.75] }
    : { root, head, eyes, near, far, rest: [-0.3, 0.3], carry: [0.75, 1.1] };
}

function drawEyes(g: Graphics, eyes: Eyes, open: number): void {
  g.clear();
  const pill = (x: number, w: number, h: number, dy = 0) => {
    const hh = Math.max(2.4, h * open);
    g.roundRect(x - w / 2 - 2.2, dy - hh / 2 - 2.2, w + 4.4, hh + 4.4, Math.min(w, hh) / 2 + 2.2).fill({ color: C.eye, alpha: 0.2 });
    g.roundRect(x - w / 2, dy - hh / 2, w, hh, Math.min(w, hh) / 2).fill(C.eye);
  };
  switch (eyes) {
    case "success":
      g.moveTo(-10.5, 2).quadraticCurveTo(-7, -5, -3.5, 2).moveTo(3.5, 2).quadraticCurveTo(7, -5, 10.5, 2)
        .stroke({ width: 3, color: C.eye, cap: "round", join: "round" });
      return;
    case "blocked": pill(-7, 7, 2.6); pill(7, 6.2, 2.6); return;
    case "waiting":
      g.circle(-7, -2.5, 4.4).fill({ color: C.eye, alpha: 0.2 }); g.circle(-7, -2.5, 2.4).fill(C.eye);
      g.circle(7, -2.5, 4.2).fill({ color: C.eye, alpha: 0.2 }); g.circle(7, -2.5, 2.2).fill(C.eye);
      return;
    case "questioning": pill(-7, 6.6, 14.5); pill(7, 5.6, 8, 2.5); return;
    case "carrying": pill(-7, 6.6, 9); pill(7, 5.8, 9); return;
    case "idle": pill(-7, 6.6, 12.5); pill(7, 5.8, 12.5);
  }
}

type Anim = { step: Step; prev: World; next: World; from: Facing; start: number; turn: number; action: number; done: () => void };

export class RoomScene {
  private readonly root = new Container();
  private readonly actors = new Container();
  private readonly shadows = new Container();
  private readonly robot = new Container();
  private readonly robotArt = new Container();
  private readonly robotShadow: Sprite;
  private readonly front: View;
  private readonly back: View;
  private readonly cubes = new Map<string, { art: Container; shadow: Sprite }>();
  private readonly pulses = new Map<string, Container>();
  private readonly gates = new Map<string, { art: Graphics; open: boolean | null }>();
  private readonly chargers = new Map<string, Text>();
  private pulseId: string | null = null;
  private readonly bounds: { x: number; y: number; w: number; h: number };
  private readonly shadowTexture = softShadowTexture();
  private world: World;
  private facing: Facing = "south";
  private pose: Pose;
  private anim: Anim | null = null;
  private mood: Mood = "idle";
  private moodAt = 0;
  private pulseAt = -1e9;
  private reduced = false;
  private speed = 1;
  private eyeKey = "";
  private readonly app: Application;
  private readonly tick = () => this.update(performance.now());

  constructor(app: Application, world: World) {
    this.app = app;
    this.world = world;
    this.pose = restPose(world, this.facing);
    const N = world.size;
    const room = drawRoom(N);
    const drop = new Sprite(this.shadowTexture);
    const c = project(N / 2, N / 2, -SLAB);
    drop.anchor.set(0.5); drop.position.set(c.x, c.y + 26); drop.width = N * TILE.w * 1.25; drop.height = N * TILE.h * 1.05; drop.alpha = 0.75;
    const floorObjects = new Container();
    for (const id of Object.keys(world.zones).sort()) floorObjects.addChild(drawZone(world.zones[id] ?? []));
    for (const lane of world.lanes ?? []) {
      const decal = floorDecal(lane.cell.x, lane.cell.y, 2), arrow = new Graphics();
      arrow.roundRect(-43, -43, 86, 86, 10).fill({ color: 0x75b4aa, alpha: 0.55 });
      arrow.poly([-30, -6, 8, -6, 8, -25, 32, 0, 8, 25, 8, 6, -30, 6]).fill(0x164e49);
      arrow.position.set(50, 50); arrow.rotation = lane.direction === "east" ? 0 : lane.direction === "south" ? Math.PI / 2 : lane.direction === "west" ? Math.PI : -Math.PI / 2;
      decal.art.addChild(arrow); floorObjects.addChild(decal.root);
    }
    for (const d of world.docks) {
      const art = drawDock(d.cell);
      floorObjects.addChild(art.root);
      this.pulses.set(d.id, art.pulse);
      const plate = (world.gates ?? []).some(g => g.plateId === d.id || g.requires?.includes(d.id));
      if (plate || d.charge || d.transferTo) {
        const decal = floorDecal(d.cell.x, d.cell.y, 4.5);
        decal.art.addChild(new Graphics().roundRect(10, 10, 80, 80, 8)
          .stroke({ width: 8, color: d.transferTo ? 0x586fd3 : plate ? 0x9b65c2 : 0x16836c }));
        floorObjects.addChild(decal.root);
      }
    }

    this.front = robotView(true); this.back = robotView(false);
    this.robotArt.addChild(this.front.root, this.back.root);
    this.robot.addChild(this.robotArt);
    this.robotShadow = this.shadowSprite(60, 26);
    this.actors.sortableChildren = true;
    // Internal divider cells are simulator obstacles, distinct from painted
    // zones. Draw them in depth order with actors so the route is readable.
    for (const cell of world.walls) {
      const obstacle = new Graphics();
      box(obstacle, cell.x + 0.04, cell.y + 0.04, cell.x + 0.96, cell.y + 0.96, 0, 34,
        { top: C.wallTop, left: C.wallLeft, right: C.wallRight });
      obstacle.zIndex = depth(cell.x + 0.5, cell.y + 0.5) * 100;
      this.actors.addChild(obstacle);
    }
    for (const gate of world.gates ?? []) {
      const art = new Graphics(); art.zIndex = depth(gate.cell.x + 0.5, gate.cell.y + 0.5) * 100;
      this.gates.set(gate.id, { art, open: null }); this.actors.addChild(art);
      const name = badge(`${gate.latch ? "L" : "G"}${gate.label.replace(/\D+/g, "")}${gate.requires?.length ? "&" : ""}`), p = project(gate.cell.x + 0.5, gate.cell.y + 0.5, 43);
      name.position.set(p.x, p.y); name.zIndex = art.zIndex + 1; this.actors.addChild(name);
    }
    this.actors.addChild(this.robot);
    for (const cube of world.cubes) {
      const art = drawCube(cube.id, cube.moveCost === 2), shadow = this.shadowSprite(66, 30);
      this.cubes.set(cube.id, { art, shadow });
      this.actors.addChild(art);
    }
    for (const d of world.docks) {
      const number = d.label.replace(/\D+/g, "") || d.label;
      const isPlate = (world.gates ?? []).some(g => g.plateId === d.id || g.requires?.includes(d.id));
      const b = badge(`${d.transferTo ? "T" : isPlate ? "P" : d.charge ? "+" : ""}${number}${d.accepts ? `:${d.accepts.map(id => id.slice(5).toUpperCase()).join("")}` : ""}`), p = project(d.cell.x + 0.9, d.cell.y + 0.14, 4); // right corner, clear of cube letters
      b.position.set(p.x, p.y); b.zIndex = depth(d.cell.x + 0.9, d.cell.y + 0.14) * 100;
      this.actors.addChild(b);
      if (d.charge) {
        const count = new Text({ text: "", style: { fontFamily: FONT, fontSize: 11, fontWeight: "700", fill: 0x09604e }, resolution: 2 });
        const at = project(d.cell.x + 0.4, d.cell.y + 0.7, 6); count.anchor.set(0.5); count.position.set(at.x, at.y);
        count.zIndex = b.zIndex + 1; this.chargers.set(d.id, count); this.actors.addChild(count);
      }
    }
    // A neutral name on the front edge of each marked area.
    for (const id of Object.keys(world.zones).sort()) {
      const front = [...(world.zones[id] ?? [])].sort((a, b) => b.x + b.y - (a.x + a.y))[0];
      if (!front) continue;
      const b = badge(id.replace(/-/g, " ")), p = project(front.x + 0.5, front.y + 0.95, 2);
      b.position.set(p.x, p.y); b.zIndex = depth(front.x + 0.5, front.y + 0.95) * 100;
      this.actors.addChild(b);
    }
    this.root.addChild(drop, room.base, room.walls, floorObjects, this.shadows, this.actors, room.front);
    app.stage.addChild(this.root);

    const left = project(-WALL, N + LIP), right = project(N + LIP, -WALL), top = project(-WALL, -WALL, 142), bottom = project(N + LIP, N + LIP, -SLAB);
    this.bounds = { x: left.x - 12, y: top.y, w: right.x - left.x + 24, h: bottom.y - top.y + 24 };
    this.update(performance.now());
    app.ticker.add(this.tick);
  }

  private shadowSprite(w: number, h: number): Sprite {
    const s = new Sprite(this.shadowTexture);
    s.anchor.set(0.5); s.width = w; s.height = h;
    this.shadows.addChild(s);
    return s;
  }

  // Show a newly committed world. One microstep animates; anything else snaps.
  present(next: World, animate: boolean, done: () => void): void {
    if (this.anim) this.finish();
    const step = animate ? stepBetween(this.world, next) : null;
    if (!step) {
      if (!animate) this.facing = "south";
      this.world = next; this.pose = restPose(next, this.facing);
      this.update(performance.now());
      queueMicrotask(done);
      return;
    }
    const t = timing(step, this.facing, this.reduced, this.speed);
    this.anim = { step, prev: this.world, next, from: this.facing, start: performance.now(), turn: t.turn, action: t.action, done };
  }

  // Stop: complete the current microstep immediately.
  snap(): void { if (this.anim) this.finish(); this.update(performance.now()); }

  setMood(mood: Mood): void {
    if (mood === this.mood) return;
    this.mood = mood; this.moodAt = performance.now();
    if (mood === "success") { this.pulseId = this.occupiedDock() ?? this.pulseId; this.pulseAt = this.moodAt; }
  }
  setOptions(reduced: boolean, speed: number): void { this.reduced = reduced; this.speed = speed; }

  layout(width: number, height: number): void {
    const b = this.bounds, s = Math.min(width / b.w, height / b.h);
    this.root.scale.set(s);
    this.root.position.set((width - b.w * s) / 2 - b.x * s, (height - b.h * s) / 2 - b.y * s);
  }

  // Top of the robot's head in canvas CSS pixels, for the DOM speech bubble.
  headPoint(): Point { const p = this.robot.toGlobal({ x: 0, y: HEAD_TOP }); return { x: p.x, y: p.y }; }

  destroy(): void { this.app.ticker.remove(this.tick); this.shadowTexture.destroy(true); }

  private finish(): void {
    const a = this.anim;
    if (!a) return;
    this.anim = null;
    this.facing = a.step.facing; this.world = a.next; this.pose = restPose(a.next, this.facing);
    if (a.step.kind === "place" || a.step.kind === "transfer") { const to = a.step.to; this.pulseId = a.next.docks.find(d => d.cell.x === to.x && d.cell.y === to.y)?.id ?? null; this.pulseAt = performance.now(); }
    a.done();
  }

  // The dock holding a cube, for the success pulse.
  private occupiedDock(): string | null {
    return this.world.docks.find(d => this.world.cubes.some(c => c.cell && c.cell.x === d.cell.x && c.cell.y === d.cell.y))?.id ?? null;
  }

  private update(now: number): void {
    let turn: { p: number; from: Facing; to: Facing } | null = null, t = 1;
    const a = this.anim;
    if (a) {
      const el = now - a.start;
      if (el >= a.turn + a.action) this.finish();
      else if (el < a.turn) { turn = { p: el / a.turn, from: a.from, to: a.step.facing }; this.pose = restPose(a.prev, a.from); }
      else { t = (el - a.turn) / a.action; this.pose = poseAt(a.prev, a.step, t); }
    }
    for (const gate of this.world.gates ?? []) {
      const view = this.gates.get(gate.id), open = gateOpen(this.world, gate);
      if (!view || view.open === open) continue;
      view.open = open; view.art.clear();
      box(view.art, gate.cell.x + 0.08, gate.cell.y + 0.08, gate.cell.x + 0.92, gate.cell.y + 0.92, 0, open ? 4 : 34,
        open ? { top: 0x55b28e, left: 0x2e8865, right: 0x21694e } : { top: 0xe5b259, left: 0xb77637, right: 0x945828 });
    }
    for (const d of this.world.docks) if (d.charge) {
      const label = this.chargers.get(d.id), text = d.charge.uses ? `+${d.charge.amount} (${d.charge.uses})` : "spent";
      if (label && label.text !== text) label.text = text;
    }
    const step = this.anim?.step ?? null, moving = !!this.anim && !turn;
    const pose = this.pose, motion = !this.reduced;
    const rc = project(pose.robot.x + 0.5, pose.robot.y + 0.5);
    const facing = turn ? (turn.p < 0.5 ? turn.from : turn.to) : pose.facing;
    const squash = turn && motion ? (turn.p < 0.5 ? 1 - 0.36 * turn.p : 0.82 + 0.36 * (turn.p - 0.5)) : 1;
    const isFront = facing === "south" || facing === "east", mirror = facing === "east" || facing === "north" ? -1 : 1;
    const view = isFront ? this.front : this.back;
    this.front.root.visible = isFront; this.back.root.visible = !isFront;

    let bob = 0, lean = 0;
    if (motion) {
      if (moving && step?.kind === "move") {
        bob = -Math.abs(Math.sin(Math.PI * t)) * 2.4;
        lean = Math.sign(project(step.to.x, step.to.y).x - project(step.from.x, step.from.y).x) * 0.05;
      } else if (moving && step && t < 0.35) {
        bob = Math.sin(Math.PI * t / 0.35) * 2; // anticipation dip before lifting or setting down
        lean = (isFront ? -1 : 1) * mirror * 0.06 * Math.sin(Math.PI * t / 0.35);
      } else if (!this.anim && (this.mood === "idle" || this.mood === "waiting")) bob = Math.sin(now / 420) * 1.4;
      if (this.mood === "success" && !this.anim) { const el = now - this.moodAt; if (el < 480) bob -= 13 * Math.sin(Math.PI * el / 480); }
    }
    this.robot.position.set(rc.x, rc.y);
    this.robot.zIndex = depth(pose.robot.x + 0.5, pose.robot.y + 0.5) * 100;
    this.robotArt.scale.x = mirror * squash;
    this.robotArt.position.y = bob; this.robotArt.rotation = lean;
    this.robotShadow.position.set(rc.x, rc.y + 1);
    const tilt = this.mood === "questioning" ? 0.1 : this.mood === "blocked" ? 0.06 : 0;
    const tiltIn = motion ? ease(Math.min(1, (now - this.moodAt) / 220)) : 1;
    view.head.rotation = tilt * tiltIn * (isFront ? -1 : 1);

    // Cubes: on the floor, in the hand, or blending between along a small arc.
    const anchorFor = (f: Facing) => {
      const front = f === "south" || f === "east", m = f === "east" || f === "north" ? -1 : 1;
      return { x: (front ? -24 : -21) * BOT * m, y: (front ? -12 : -22) * BOT, z: front ? 1 : -1 };
    };
    const from = anchorFor(turn ? turn.from : facing), to = anchorFor(facing);
    const k = turn ? ease(turn.p) : 1;
    const hand = { x: rc.x + lerp(from.x, to.x, k), y: rc.y + lerp(from.y, to.y, k) + bob, z: (turn ? (turn.p < 0.5 ? from.z : to.z) : to.z) };
    let carry = 0;
    for (const cp of pose.cubes) {
      const rig = this.cubes.get(cp.id);
      if (!rig) continue;
      rig.art.alpha = moving && step?.kind === "transfer" && step.cubeId === cp.id ? Math.abs(2 * t - 1) : 1;
      const e = ease(cp.hand);
      carry = Math.max(carry, e);
      if (cp.floor && e < 1) {
        const fp = project(cp.floor.x + 0.5, cp.floor.y + 0.5);
        rig.art.position.set(lerp(fp.x, hand.x, e), lerp(fp.y, hand.y, e) - (motion ? Math.sin(Math.PI * e) * 9 : 0));
        rig.art.scale.set(1 - 0.22 * e);
        rig.art.zIndex = e > 0.5 ? this.robot.zIndex + hand.z : depth(cp.floor.x + 0.5, cp.floor.y + 0.5) * 100;
        rig.shadow.visible = true; rig.shadow.alpha = 1 - e; rig.shadow.position.set(fp.x, fp.y + 1);
      } else {
        rig.art.position.set(hand.x, hand.y); rig.art.scale.set(0.78);
        rig.art.zIndex = this.robot.zIndex + hand.z;
        rig.shadow.visible = false;
      }
    }
    for (const v of [this.front, this.back]) {
      v.near.rotation = lerp(v.rest[0], v.carry[0], carry);
      v.far.rotation = lerp(v.rest[1], v.carry[1], carry);
    }

    if (this.front.eyes) {
      const eyes: Eyes = this.mood === "idle" && carry > 0.5 ? "carrying" : this.mood;
      const blinks = eyes === "idle" || eyes === "carrying" || eyes === "questioning";
      const open = blinks && now % 3900 < 120 ? 0.2 : 1;
      const key = eyes + open;
      if (key !== this.eyeKey) { this.eyeKey = key; drawEyes(this.front.eyes, eyes, open); }
    }

    const pe = now - this.pulseAt, span = motion ? 700 : 300;
    for (const [id, pulse] of this.pulses) {
      pulse.visible = id === this.pulseId && pe < span;
      const ring = pulse.children[0]?.children[0];
      if (pulse.visible && ring) { ring.scale.set(motion ? 1 + 0.16 * pe / span : 1); ring.alpha = motion ? 0.75 * (1 - pe / span) : 0.6; }
    }
  }
}
