// The glowing centre of a flying talisman is solid. The fluttering paper and trail are cosmetic.
import { THREE } from './core.js';
export const RADIUS = .19;
export const patterns = {
  low:      { y: .44, id: 2, col: [6, 2.7, .26], action: 'Jump' },
  high:     { y: 1.56, id: 3, col: [.42, 3.7, 5], action: 'Crouch' },
  standard: { y: 1.04, id: 4, col: [4.7, .85, 4], action: 'Sidestep' }
};

// Earliest contact during this tick, in [0,1]. Work in the target's frame so
// a fast sidestep or a jump that crosses a charm between frames is counted once.
export function cylinderHit(a, b, start, end, height, radius) {
  const x = a.x - start.x, y = a.y - start.y, z = a.z - start.z;
  const dx = b.x - end.x - x, dy = b.y - end.y - y, dz = b.z - end.z - z;
  let lo = 0, hi = 1;
  if (Math.abs(dy) < 1e-9) {
    if (y < -RADIUS || y > height + RADIUS) return Infinity;
  } else {
    const u = (-RADIUS - y) / dy, v = (height + RADIUS - y) / dy;
    lo = Math.max(lo, Math.min(u, v));
    hi = Math.min(hi, Math.max(u, v));
  }
  if (lo > hi) return Infinity;
  const r = radius + RADIUS;
  if ((x + lo * dx) ** 2 + (z + lo * dz) ** 2 <= r * r) return lo;
  const A = dx * dx + dz * dz, B = dx * x + dz * z;
  const discriminant = B * B - A * (x * x + z * z - r * r);
  if (A < 1e-12 || discriminant < 0) return Infinity;
  const u = (-B - Math.sqrt(discriminant)) / A;
  return u >= lo && u <= hi ? u : Infinity;
}

// Use the same solid props and walls that stop the runner. No invisible cover
// from decorations or from the bounding rectangle of the whole bridge.
export function roadCover(lanes) {
  const posts = [], walls = [];
  for (const l of lanes) {
    for (const o of l.posts) posts.push({ ...o, y: 0 });
    for (const w of l.walls) walls.push(new THREE.Box3(
      new THREE.Vector3(w.x0, 0, w.z0), new THREE.Vector3(w.x1, w.h, w.z1)
    ).expandByScalar(RADIUS));
  }
  const ray = new THREE.Ray(), at = new THREE.Vector3();
  return (a, b) => {
    let first = Infinity;
    for (const o of posts) {
      if (o.z < Math.min(a.z, b.z) - o.r - RADIUS || o.z > Math.max(a.z, b.z) + o.r + RADIUS) continue;
      first = Math.min(first, cylinderHit(a, b, o, o, o.h, o.r));
    }
    ray.origin.copy(a);
    const length = ray.direction.subVectors(b, a).length();
    if (length) ray.direction.divideScalar(length);
    for (const box of walls) {
      if (box.containsPoint(a)) return 0;
      if (length && ray.intersectBox(box, at)) {
        const u = at.distanceTo(a) / length;
        if (u <= 1) first = Math.min(first, u);
      }
    }
    return first;
  };
}

// A single tree over the original sculpt, shared across all bells and graphics
// settings. Never change collision when the renderer swaps in a distant mesh.
const trees = new WeakMap();
function treeFor(geo) {
  if (trees.has(geo)) return trees.get(geo);
  const faces = [], p = geo.attributes.position, index = geo.index.array;
  const vertex = i => new THREE.Vector3().fromBufferAttribute(p, index[i]);
  for (let i = 0; i < index.length; i += 3) {
    const face = new THREE.Triangle(vertex(i), vertex(i + 1), vertex(i + 2));
    faces.push({ face, centre: face.getMidpoint(new THREE.Vector3()) });
  }
  function split(items) {
    const box = new THREE.Box3();
    for (const { face } of items) box.expandByPoint(face.a).expandByPoint(face.b).expandByPoint(face.c);
    if (items.length <= 12) return { box, items };
    const size = box.getSize(new THREE.Vector3());
    const axis = size.x > size.y && size.x > size.z ? 'x' : size.y > size.z ? 'y' : 'z';
    items.sort((a, b) => a.centre[axis] - b.centre[axis]);
    const mid = items.length >> 1;
    return { box, left: split(items.slice(0, mid)), right: split(items.slice(mid)) };
  }
  const tree = split(faces);
  trees.set(geo, tree);
  return tree;
}

const from = new THREE.Vector3(), to = new THREE.Vector3(), delta = new THREE.Vector3();
const centre = new THREE.Vector3(), normal = new THREE.Vector3(), sweep = new THREE.Box3();
// Conservative advancement against the closest point also catches edges, the
// flared lip and glancing blows. The supporting plane bounds the next safe step.
function sweepTree(node, r, first) {
  if (!node.box.intersectsBox(sweep)) return first;
  if (!node.items) return sweepTree(node.right, r, sweepTree(node.left, r, first));
  for (const { face } of node.items) {
    let u = 0;
    for (let i = 0; i < 12 && u <= 1 && u < first; i++) {
      centre.copy(from).addScaledVector(delta, u);
      face.closestPointToPoint(centre, normal);
      normal.sub(centre);
      const d = normal.length();
      if (d <= r + .0001) { first = u; break; }
      const approach = delta.dot(normal) / d;
      if (approach <= 0) break;
      u += (d - r) / approach;
    }
  }
  return first;
}

export function bellCover(mesh) {
  const tree = treeFor(mesh.geometry);
  const previous = new THREE.Matrix4(), current = new THREE.Matrix4();
  let radius, ready = false;
  return {
    mesh,
    update(reset) {
      mesh.updateWorldMatrix(true, false);
      previous.copy(current);
      current.copy(mesh.matrixWorld).invert();
      radius = RADIUS * current.getMaxScaleOnAxis();
      if (!ready || reset) previous.copy(current);
      ready = true;
    },
    hit(a, b) {
      // Transform both endpoints, including parent swing, pivot, offset and scale.
      from.copy(a).applyMatrix4(previous);
      to.copy(b).applyMatrix4(current);
      delta.subVectors(to, from);
      sweep.makeEmpty().expandByPoint(from).expandByPoint(to).expandByScalar(radius);
      return sweepTree(tree, radius, Infinity);
    }
  };
}
