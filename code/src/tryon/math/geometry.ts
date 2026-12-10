// Camera model shared by every solver: the virtual perspective camera MediaPipe's
// face geometry assumes (63° vertical FOV). Units: centimetres, camera looks down -z.

export const CAMERA_VFOV_DEG = 63;
export const TAN_HALF_FOV = Math.tan((CAMERA_VFOV_DEG * Math.PI) / 360);

export type Vec3 = { x: number; y: number; z: number };

/** Normalised image point (origin top-left) at distance `depth` in front of the camera -> camera space. */
export function unproject(u: number, v: number, depth: number, aspect: number): Vec3 {
  return {
    x: (2 * u - 1) * TAN_HALF_FOV * aspect * depth,
    y: (1 - 2 * v) * TAN_HALF_FOV * depth,
    z: -depth,
  };
}

/** Camera space -> normalised image point. */
export function project(p: Vec3, aspect: number): { u: number; v: number } {
  const d = -p.z;
  return {
    u: (p.x / (TAN_HALF_FOV * aspect * d) + 1) / 2,
    v: (1 - p.y / (TAN_HALF_FOV * d)) / 2,
  };
}

/** Focal length in pixels for an image of height `h`. */
export const focalPx = (h: number) => h / 2 / TAN_HALF_FOV;

/**
 * Pinhole depth from known metric segment lengths.
 * Uses only the in-plane (x, y) component of each metric segment so foreshortening cancels:
 * a segment tilted away from the camera is shorter in BOTH the image and its x/y metric part.
 */
export function pinholeDepth(
  pairs: Array<[number, number]>,
  image: Array<{ x: number; y: number }>,
  world: Array<{ x: number; y: number }>,
  width: number,
  height: number,
  worldScale = 100, // metres -> cm
): number {
  let metric = 0;
  let pixels = 0;
  for (const [a, b] of pairs) {
    metric += Math.hypot(world[b].x - world[a].x, world[b].y - world[a].y) * worldScale;
    pixels += Math.hypot((image[b].x - image[a].x) * width, (image[b].y - image[a].y) * height);
  }
  if (pixels < 1e-6) return NaN;
  return (focalPx(height) * metric) / pixels;
}

export const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const scale = (a: Vec3, s: number): Vec3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, scale(sub(b, a), t));
export const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
export const len = (a: Vec3) => Math.hypot(a.x, a.y, a.z);
export const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
export const norm = (a: Vec3): Vec3 => {
  const l = len(a) || 1;
  return scale(a, 1 / l);
};

/** Gram–Schmidt: orthonormal basis with x exact, y as close to `yHint` as possible. */
export function basis(x: Vec3, yHint: Vec3): { x: Vec3; y: Vec3; z: Vec3 } {
  const xn = norm(x);
  const y = norm(sub(yHint, scale(xn, dot(yHint, xn))));
  return { x: xn, y, z: cross(xn, y) };
}
