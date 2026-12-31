// Projection for the hero scene: 2:1 isometric, drawn at build time. x runs to the lower right, y to the
// lower left, z up. Faces the visitor sees are the ones at the largest x ("right") and largest y ("left").
export const VIEW = { width: 740, height: 660 };
const ORIGIN = { x: 370, y: 304 };
const KX = 0.9;
const KY = 0.45;
const round = (n: number) => Math.round(n * 10) / 10;

export type Point = [x: number, y: number, z?: number];

export function project([x, y, z = 0]: Point) {
  return { x: round(ORIGIN.x + (x - y) * KX), y: round(ORIGIN.y + (x + y) * KY - z) };
}

export function line(points: Point[]) {
  return points.map((p, i) => `${i ? "L" : "M"}${project(p).x} ${project(p).y}`).join("");
}

export const shape = (points: Point[]) => `${line(points)}z`;

export const ground = (x0: number, y0: number, x1: number, y1: number, z = 0) =>
  shape([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]);

// A circle on the ground becomes an ellipse with a 2:1 ratio.
export function disc(x: number, y: number, r: number) {
  const c = project([x, y]);
  return { cx: c.x, cy: c.y, rx: round(r * KX * Math.SQRT2), ry: round(r * KY * Math.SQRT2) };
}

export interface Box {
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  z?: number;
}

export function faces({ x, y, w, d, h, z = 0 }: Box) {
  const X = x + w;
  const Y = y + d;
  const top = z + h;
  return {
    roof: ground(x, y, X, Y, top),
    left: shape([[x, Y, z], [X, Y, z], [X, Y, top], [x, Y, top]]),
    right: shape([[X, y, z], [X, Y, z], [X, Y, top], [X, y, top]]),
  };
}

// One window: side, floor (0 = ground) and column.
export function pane(b: Box, side: "left" | "right", floor: number, col: number, cols: number, floorH: number) {
  const span = side === "left" ? b.w : b.d;
  const step = (span - 12) / cols;
  const from = 6 + step * col + step * 0.18;
  const to = from + step * 0.64;
  const z0 = (b.z ?? 0) + floor * floorH + floorH * 0.28;
  const z1 = z0 + floorH * 0.52;
  const at = (s: number, z: number): Point =>
    side === "left" ? [b.x + s, b.y + b.d, z] : [b.x + b.w, b.y + s, z];
  return shape([at(from, z0), at(to, z0), at(to, z1), at(from, z1)]);
}
