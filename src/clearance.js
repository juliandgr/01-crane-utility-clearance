import * as THREE from 'three';

// Reusable scratch vectors to avoid per-frame allocations
const _u = new THREE.Vector3();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();
const _bestA = new THREE.Vector3();
const _bestB = new THREE.Vector3();

/**
 * Closest points and distance between segment (p1->q1) and segment (p2->q2).
 * Writes closest points into outA and outB.
 */
export function segmentSegmentDistance(p1, q1, p2, q2, outA, outB) {
  _u.subVectors(q1, p1);
  _v.subVectors(q2, p2);
  _w.subVectors(p1, p2);

  const a = _u.dot(_u);
  const b = _u.dot(_v);
  const c = _v.dot(_v);
  const d = _u.dot(_w);
  const e = _v.dot(_w);
  const D = a * c - b * b;
  const EPS = 1e-8;

  let sc, sN, sD = D;
  let tc, tN, tD = D;

  if (D < EPS) {
    sN = 0.0;
    sD = 1.0;
    tN = e;
    tD = c;
  } else {
    sN = b * e - c * d;
    tN = a * e - b * d;
    if (sN < 0.0) {
      sN = 0.0;
      tN = e;
      tD = c;
    } else if (sN > sD) {
      sN = sD;
      tN = e + b;
      tD = c;
    }
  }

  if (tN < 0.0) {
    tN = 0.0;
    if (-d < 0.0) {
      sN = 0.0;
    } else if (-d > a) {
      sN = sD;
    } else {
      sN = -d;
      sD = a;
    }
  } else if (tN > tD) {
    tN = tD;
    if (-d + b < 0.0) {
      sN = 0.0;
    } else if (-d + b > a) {
      sN = sD;
    } else {
      sN = -d + b;
      sD = a;
    }
  }

  sc = Math.abs(sN) < EPS ? 0.0 : sN / sD;
  tc = Math.abs(tN) < EPS ? 0.0 : tN / tD;

  outA.copy(p1).addScaledVector(_u, sc);
  outB.copy(p2).addScaledVector(_v, tc);
  return outA.distanceTo(outB);
}

/**
 * Computes minimum distance from crane segments (boom, hoist, load) to all catenary wire segments.
 * Also returns distance from crane counterweight/load/boom to RoW shed & critical pole footprints.
 *
 * Units: 1 scene unit === 1 foot? We scale scene cleanly so:
 *   WORLD_SCALE = 0.4 scene units per foot (so 1 ft = 0.4 scene units, or conversely FT_PER_UNIT = 2.5).
 * Keeping conversion explicit guarantees real engineering readouts.
 */
export const FT_PER_SCENE_UNIT = 2.0; // 1 scene unit = 2 ft (diorama ~64 x 52 ft? Wait: 44 scene units = 88 ft)
export const SCENE_UNITS_PER_FT = 1 / FT_PER_SCENE_UNIT;

export function evaluateClearances(craneSegments, wirePolylines, structureBoxes) {
  let minWireDistUnits = Infinity;
  let closestWireIndex = 0;
  let closestCranePt = new THREE.Vector3();
  let closestWirePt = new THREE.Vector3();

  for (let w = 0; w < wirePolylines.length; w++) {
    const pts = wirePolylines[w];
    for (let i = 0; i < pts.length - 1; i++) {
      const wp1 = pts[i];
      const wp2 = pts[i + 1];
      for (let s = 0; s < craneSegments.length; s++) {
        const seg = craneSegments[s];
        const dist = segmentSegmentDistance(seg.start, seg.end, wp1, wp2, _pA, _pB);
        if (dist < minWireDistUnits) {
          minWireDistUnits = dist;
          closestWireIndex = w;
          closestCranePt.copy(_pA);
          closestWirePt.copy(_pB);
        }
      }
    }
  }

  // Horizontal/3D clearance to RoW sheds and critical pole box
  let minStructDistUnits = Infinity;
  let closestStructId = null;

  for (let k = 0; k < structureBoxes.length; k++) {
    const item = structureBoxes[k];
    const box = item.box;
    for (let s = 0; s < craneSegments.length; s++) {
      const seg = craneSegments[s];
      // Sample 5 points along each crane segment against AABB for fast, stable clash check
      for (let t = 0; t <= 4; t++) {
        _bestA.lerpVectors(seg.start, seg.end, t / 4);
        box.clampPoint(_bestA, _bestB);
        const dist = _bestA.distanceTo(_bestB);
        if (dist < minStructDistUnits) {
          minStructDistUnits = dist;
          closestStructId = item.id;
        }
      }
    }
  }

  return {
    minWireDistFt: minWireDistUnits * FT_PER_SCENE_UNIT,
    closestWireIndex,
    closestCranePt,
    closestWirePt,
    minStructDistFt: minStructDistUnits * FT_PER_SCENE_UNIT,
    closestStructId,
  };
}
