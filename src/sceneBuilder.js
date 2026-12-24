import * as THREE from 'three';
import { SCENE_UNITS_PER_FT } from './clearance.js';

// Shared matte flat-shaded material factory per STYLE_GUIDE.md
function matteMat(color, roughness = 0.88, metalness = 0.05, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness,
    metalness,
    ...extra,
  });
}

function makeWireMat(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
  });
}

/**
 * Builds the complete Coastal Salt Marsh / Breezy Morning diorama
 * and returns handles for real-time updates (crane pose, wind, MAD zones, arcs).
 */
export function buildCoastalDiorama(scene, options = {}) {
  const isMobile = Boolean(options.isMobile);

  // Coastal Morning Palette & Fog (overrides default warm-afternoon palette)
  const bgColor = new THREE.Color('#95AFC2');
  scene.background = bgColor;
  scene.fog = new THREE.Fog('#9FB8CA', 78, 175);

  // Lighting: Breezy Morning Coastal Sun + Cool Sky Fill + Soft Rim
  const sunLight = new THREE.DirectionalLight('#FFF0D8', 2.05);
  sunLight.position.set(36, 48, 28);
  sunLight.castShadow = true;
  const shadowSize = isMobile ? 1024 : 2048;
  sunLight.shadow.mapSize.set(shadowSize, shadowSize);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 140;
  const d = 38;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight);

  const hemiLight = new THREE.HemisphereLight('#D8EBF8', '#6B6652', 0.98);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight('#B7D3E8', 0.42);
  rimLight.position.set(-34, 24, -26);
  scene.add(rimLight);

  // =========================================================================
  // 1. THICK COASTAL DIORAMA SLAB (SAND, PEAT, EMBANKMENT, TIDAL CHANNEL)
  // =========================================================================
  const SLAB_W = 54;
  const SLAB_D = 44;
  const baseGroup = new THREE.Group();
  scene.add(baseGroup);

  // Deep geological cutaway base
  const bedrock = new THREE.Mesh(
    new THREE.BoxGeometry(SLAB_W, 4.2, SLAB_D),
    matteMat('#4A5358', 0.95, 0.04)
  );
  bedrock.position.set(0, -3.2, 0);
  bedrock.receiveShadow = true;
  baseGroup.add(bedrock);

  // Lower silt / marsh sand layer (visible along the channel cutaway)
  const siltLayer = new THREE.Mesh(
    new THREE.BoxGeometry(SLAB_W, 1.8, SLAB_D),
    matteMat('#8C8168', 0.92, 0.02)
  );
  siltLayer.position.set(0, -0.35, 0);
  siltLayer.receiveShadow = true;
  baseGroup.add(siltLayer);

  // South coastal marshland terrace (z from -2 to +22)
  const marshLand = new THREE.Mesh(
    new THREE.BoxGeometry(SLAB_W, 1.65, 24),
    matteMat('#7E8C62', 0.91, 0.02)
  );
  marshLand.position.set(0, 1.35, 10);
  marshLand.receiveShadow = true;
  marshLand.castShadow = true;
  baseGroup.add(marshLand);

  // North far marsh bank strip (z from -22 to -16)
  const northBank = new THREE.Mesh(
    new THREE.BoxGeometry(SLAB_W, 1.45, 6.2),
    matteMat('#76845C', 0.92, 0.02)
  );
  northBank.position.set(0, 1.25, -18.9);
  northBank.receiveShadow = true;
  northBank.castShadow = true;
  baseGroup.add(northBank);

  // Compacted sandy-gravel approach pad where the crane operates
  const cranePad = new THREE.Mesh(
    new THREE.BoxGeometry(20, 0.48, 12),
    matteMat('#B4AA94', 0.92, 0.03)
  );
  cranePad.position.set(-4.5, 2.38, 7.6);
  cranePad.receiveShadow = true;
  cranePad.castShadow = true;
  baseGroup.add(cranePad);

  // Gravel shoulder berm / slight edge slope on SE corner
  const sePad = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.25, 19),
    matteMat('#9B957E', 0.93, 0.02)
  );
  sePad.position.set(17.5, 2.26, 7.5);
  sePad.receiveShadow = true;
  baseGroup.add(sePad);

  // Coastal tidal channel water (animated vertex ripples)
  const waterGeo = new THREE.PlaneGeometry(SLAB_W - 0.15, 14.2, 32, 10);
  waterGeo.rotateX(-Math.PI / 2);
  const waterPos = waterGeo.attributes.position;
  const waterBaseY = new Float32Array(waterPos.count);
  for (let i = 0; i < waterPos.count; i++) {
    waterBaseY[i] = waterPos.getY(i);
  }
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#4F8290',
    flatShading: true,
    roughness: 0.42,
    metalness: 0.12,
    transparent: true,
    opacity: 0.84,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, 0.88, -9.0);
  waterMesh.receiveShadow = true;
  baseGroup.add(waterMesh);

  // Front/side cutaway water glass slab edges so the channel reads as a crisp volume
  const waterSideMat = new THREE.MeshStandardMaterial({
    color: '#3F6E7D',
    roughness: 0.35,
    metalness: 0.1,
    transparent: true,
    opacity: 0.72,
  });
  const waterEdgeGeo = new THREE.BoxGeometry(SLAB_W - 0.16, 1.35, 14.18);
  const waterBody = new THREE.Mesh(waterEdgeGeo, waterSideMat);
  waterBody.position.set(0, 0.15, -9.0);
  baseGroup.add(waterBody);

  // Riprap stone revetment along south & north edges of the tidal channel
  const rockGeo = new THREE.DodecahedronGeometry(0.65, 0);
  const rockMat = matteMat('#7E8280', 0.94, 0.04);
  const rockCount = 58;
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rockMesh.castShadow = true;
  rockMesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let rIdx = 0;
  for (let i = 0; i < rockCount; i++) {
    const isNorth = i >= 38;
    const t = isNorth ? (i - 38) / 20 : i / 38;
    const rx = -SLAB_W * 0.48 + t * (SLAB_W * 0.96) + (Math.sin(i * 12.7) * 0.45);
    const rz = isNorth ? -15.5 + Math.cos(i * 5.3) * 0.55 : -2.1 + Math.sin(i * 7.1) * 0.65;
    const ry = 0.95 + (i % 3) * 0.28;
    dummy.position.set(rx, ry, rz);
    dummy.rotation.set(i * 0.4, i * 0.9, i * 0.3);
    const sx = 0.75 + ((i * 37) % 10) * 0.09;
    const sy = 0.45 + ((i * 19) % 10) * 0.06;
    const sz = 0.65 + ((i * 53) % 10) * 0.08;
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockMesh.setMatrixAt(rIdx++, dummy.matrix);
  }
  baseGroup.add(rockMesh);

  // =========================================================================
  // 2. INSTANCED SALT MARSH GRASS & COASTAL PINES / FENCE
  // =========================================================================
  const grassCount = isMobile ? 90 : 150;
  const grassGeo = new THREE.ConeGeometry(0.18, 0.95, 4);
  grassGeo.translate(0, 0.47, 0);
  const grassMat = matteMat('#9AA06A', 0.9, 0.02);
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  const grassSeeds = [];
  for (let i = 0; i < grassCount; i++) {
    const hash = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    const u = hash - Math.floor(hash);
    const hash2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
    const v = hash2 - Math.floor(hash2);

    let gx, gz, gy = 2.15;
    if (i % 6 === 0) {
      gx = -25 + u * 50;
      gz = -21.2 + v * 4.2;
      gy = 1.95;
    } else if (i % 2 === 0) {
      gx = -25.5 + u * 11.0;
      gz = -0.8 + v * 20.0;
    } else {
      gx = -12 + u * 22;
      gz = 14.5 + v * 6.0;
    }
    const sc = 0.65 + (i % 5) * 0.16;
    grassSeeds.push({ x: gx, y: gy, z: gz, s: sc, phase: u * Math.PI * 2 });
    dummy.position.set(gx, gy, gz);
    dummy.rotation.set(0, u * Math.PI, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
  }
  baseGroup.add(grassInst);

  // Coastal low-poly pine/cedar trees along west & north perimeter
  const treeCoords = [
    [-22.5, 2.15, 3.5, 1.1],
    [-20.2, 2.15, 9.2, 0.92],
    [-23.2, 2.15, 15.0, 1.2],
    [-18.0, 2.15, 17.5, 0.85],
    [-21.5, 1.95, -18.8, 1.05],
    [-14.2, 1.95, -19.2, 0.88],
    [13.5, 1.95, -18.6, 1.12],
    [20.8, 1.95, -19.1, 0.95],
    [23.2, 2.15, 17.2, 0.92],
  ];
  const trunkMat = matteMat('#564334', 0.94, 0.02);
  const foliageA = matteMat('#44644B', 0.9, 0.02);
  const foliageB = matteMat('#547558', 0.9, 0.02);
  const treeGroup = new THREE.Group();
  treeCoords.forEach(([tx, ty, tz, s], idx) => {
    const t = new THREE.Group();
    t.position.set(tx, ty, tz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.28 * s, 2.2 * s, 6), trunkMat);
    trunk.position.y = 1.1 * s;
    trunk.castShadow = true;
    t.add(trunk);

    const crown1 = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.55 * s, 0),
      idx % 2 === 0 ? foliageA : foliageB
    );
    crown1.position.y = 2.85 * s;
    crown1.scale.set(1, 0.9, 1);
    crown1.castShadow = true;
    crown1.receiveShadow = true;
    t.add(crown1);

    const crown2 = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.0 * s, 0),
      idx % 2 === 0 ? foliageB : foliageA
    );
    crown2.position.set(0.35 * s, 3.85 * s, -0.2 * s);
    crown2.castShadow = true;
    t.add(crown2);

    treeGroup.add(t);
  });
  baseGroup.add(treeGroup);

  // Wooden right-of-way perimeter fence along south & west edges
  const fenceGroup = new THREE.Group();
  const postMat = matteMat('#6E5D4A', 0.92, 0.02);
  const postGeo = new THREE.BoxGeometry(0.22, 1.35, 0.22);
  const railGeo = new THREE.BoxGeometry(4.2, 0.12, 0.1);
  for (let i = 0; i < 10; i++) {
    const fx = -22 + i * 4.4;
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(fx, 2.8, 20.6);
    post.castShadow = true;
    fenceGroup.add(post);
    if (i < 9) {
      const r1 = new THREE.Mesh(railGeo, postMat);
      r1.position.set(fx + 2.2, 3.15, 20.6);
      fenceGroup.add(r1);
      const r2 = new THREE.Mesh(railGeo, postMat);
      r2.position.set(fx + 2.2, 2.65, 20.6);
      fenceGroup.add(r2);
    }
  }
  baseGroup.add(fenceGroup);

  // =========================================================================
  // 3. WEATHERED TIMBER CONSTRUCTION TRESTLE OVER TIDAL CHANNEL
  // =========================================================================
  const trestleGroup = new THREE.Group();
  const timberMat = matteMat('#7C674E', 0.92, 0.02);
  const darkTimberMat = matteMat('#5E4E3B', 0.93, 0.02);
  const concCapMat = matteMat('#A8ACA8', 0.89, 0.04);
  const railOrangeMat = matteMat('#D96B27', 0.78, 0.08);

  const trestleX = -3.8;
  const trestleZRows = [0.2, -4.6, -9.4, -14.2, -18.2];
  trestleZRows.forEach((zRow) => {
    // 4 driven timber piles per bent
    for (let p = -1.5; p <= 1.5; p += 1) {
      const pile = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.31, 4.8, 8),
        darkTimberMat
      );
      pile.position.set(trestleX + p * 2.1, 0.9, zRow);
      pile.castShadow = true;
      pile.receiveShadow = true;
      trestleGroup.add(pile);
    }
    // Cross pile cap beam
    const cap = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.55, 0.7), concCapMat);
    cap.position.set(trestleX, 3.15, zRow);
    cap.castShadow = true;
    cap.receiveShadow = true;
    trestleGroup.add(cap);
  });

  // Timber deck slab + planks
  const deck = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.42, 20.6), timberMat);
  deck.position.set(trestleX, 3.62, -9.0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  trestleGroup.add(deck);

  // Subtle plank seams for architectural scale
  for (let z = -18.6; z <= 0.6; z += 1.2) {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(8.62, 0.04, 0.14), darkTimberMat);
    seam.position.set(trestleX, 3.84, z);
    trestleGroup.add(seam);
  }

  // Timber edge curbs & safety barrels
  [-4.1, 4.1].forEach((offsetX) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 20.4), concCapMat);
    curb.position.set(trestleX + offsetX, 3.98, -9.0);
    curb.castShadow = true;
    trestleGroup.add(curb);
  });

  const barrelGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.95, 8);
  const stripeGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.16, 8);
  const whiteMat = matteMat('#E6E9EC', 0.85, 0.04);
  [
    [trestleX - 3.2, 4.3, -1.2],
    [trestleX + 3.2, 4.3, -1.2],
    [trestleX + 3.2, 4.3, -13.2],
  ].forEach(([bx, by, bz]) => {
    const barrel = new THREE.Mesh(barrelGeo, railOrangeMat);
    barrel.position.set(bx, by, bz);
    barrel.castShadow = true;
    trestleGroup.add(barrel);
    const stripe = new THREE.Mesh(stripeGeo, whiteMat);
    stripe.position.set(bx, by + 0.12, bz);
    trestleGroup.add(stripe);
  });

  // Stacked staged piles next to crane pad
  for (let s = 0; s < 4; s++) {
    const stagedPile = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 9.5, 8),
      concCapMat
    );
    stagedPile.rotation.z = Math.PI / 2;
    stagedPile.position.set(-10.8, 2.9, 11.4 + s * 0.68);
    stagedPile.castShadow = true;
    trestleGroup.add(stagedPile);
  }
  baseGroup.add(trestleGroup);

  // =========================================================================
  // 4. ANONYMIZED RIGHT-OF-WAY SHEDS (SE QUADRANT)
  // =========================================================================
  const shedGroup = new THREE.Group();
  const structureBoxes = [];
  const shedHighlights = {};

  function buildShed(id, x, z, w, d, h, rotY, sidingHex) {
    const g = new THREE.Group();
    g.position.set(x, 2.38, z);
    g.rotation.y = rotY;

    const sidingMat = matteMat(sidingHex, 0.9, 0.03);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), sidingMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.hypot(w, d) * 0.56, 1.45, 4),
      matteMat('#4A535C', 0.85, 0.14)
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = h + 0.72;
    roof.castShadow = true;
    g.add(roof);

    // Door accent
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.0, 0.12),
      matteMat('#5C493A', 0.9, 0.04)
    );
    door.position.set(0, 1.0, d / 2 + 0.03);
    g.add(door);

    // Ground RoW outline box (shown when RoW Bounds toggle is on)
    const padGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 1.2, 0.12, d + 1.2));
    const outlineMat = new THREE.LineBasicMaterial({ color: '#E0A92B', transparent: true, opacity: 0.78 });
    const outline = new THREE.LineSegments(padGeo, outlineMat);
    outline.position.y = 0.08;
    g.add(outline);

    // Danger highlight box (hidden until close)
    const flashMat = new THREE.MeshBasicMaterial({
      color: '#D94330',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const flash = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, h + 1.6, d + 0.6), flashMat);
    flash.position.y = h / 2 + 0.4;
    g.add(flash);

    shedGroup.add(g);
    g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(body);
    box.expandByScalar(0.15);
    structureBoxes.push({ id, box, label: id });
    shedHighlights[id] = { flashMat, outline, outlineMat };
  }

  buildShed('RoW Shed A', 18.2, 11.4, 4.4, 3.6, 2.8, -0.18, '#B8AE9E');
  buildShed('RoW Shed B', 20.6, 3.2, 3.8, 3.2, 2.6, 0.12, '#A7A094');
  baseGroup.add(shedGroup);

  // =========================================================================
  // 5. LIVE 3-PHASE AERIAL UTILITY POLES & SWAYING CATENARY WIRES
  // =========================================================================
  const utilityGroup = new THREE.Group();
  const polePositions = [
    new THREE.Vector3(-4.2, 2.38, 17.6),
    new THREE.Vector3(7.4, 2.38, 13.0),
    new THREE.Vector3(15.2, 2.38, 3.8), // Critical corner pole near crane swing & sheds
  ];
  const poleHeight = 13.6; // ~27 ft above pad
  const crossarmYOffset = 12.6;
  const phaseOffsets = [-1.45, 0, 1.45]; // 3-phase horizontal spread on crossarm

  const poleMat = matteMat('#69533E', 0.94, 0.02);
  const crossarmMat = matteMat('#7E6449', 0.92, 0.03);
  const insulatorMat = matteMat('#56737D', 0.55, 0.12);
  const transformerMat = matteMat('#7E878D', 0.72, 0.25);

  const wireAnchors = []; // [poleIdx][phaseIdx] -> Vector3

  polePositions.forEach((pos, idx) => {
    const pg = new THREE.Group();
    pg.position.copy(pos);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.34, poleHeight, 8),
      poleMat
    );
    pole.position.y = poleHeight / 2;
    pole.castShadow = true;
    pole.receiveShadow = true;
    pg.add(pole);

    // Orient crossarm perpendicular to the line direction
    let tangent = new THREE.Vector3(1, 0, -0.4).normalize();
    if (idx === 1) {
      tangent = new THREE.Vector3().subVectors(polePositions[2], polePositions[0]).normalize();
    } else if (idx === 2) {
      tangent = new THREE.Vector3().subVectors(polePositions[2], polePositions[1]).normalize();
    } else {
      tangent = new THREE.Vector3().subVectors(polePositions[1], polePositions[0]).normalize();
    }
    const rightVec = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    const armAngle = Math.atan2(rightVec.x, rightVec.z);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 3.6), crossarmMat);
    arm.position.y = crossarmYOffset;
    arm.rotation.y = armAngle;
    arm.castShadow = true;
    pg.add(arm);

    const anchorsForPole = [];
    phaseOffsets.forEach((po) => {
      const insPos = new THREE.Vector3().copy(pos);
      insPos.y += crossarmYOffset + 0.32;
      insPos.addScaledVector(rightVec, po);
      anchorsForPole.push(insPos);

      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.42, 6), insulatorMat);
      ins.position.copy(insPos).sub(pos);
      pg.add(ins);
    });
    wireAnchors.push(anchorsForPole);

    // Pole 3 gets 3-phase transformer cans + subtle warning ring
    if (idx === 2) {
      [-0.55, 0, 0.55].forEach((offset, tIdx) => {
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 1.05, 8), transformerMat);
        can.position.set(offset * 1.1, crossarmYOffset - 1.8, tIdx === 1 ? 0.55 : -0.45);
        can.castShadow = true;
        pg.add(can);
      });
      // Down-guy wire anchor for realism
      const guyGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, crossarmYOffset - 0.5, 0),
        new THREE.Vector3(3.4, 0, -2.5),
      ]);
      pg.add(new THREE.Line(guyGeo, makeWireMat('#40464A', 0.85)));

      // Critical pole bounding box for clash checks
      const pBox = new THREE.Box3(
        new THREE.Vector3(pos.x - 0.8, pos.y, pos.z - 0.8),
        new THREE.Vector3(pos.x + 0.8, pos.y + poleHeight, pos.z + 0.8)
      );
      structureBoxes.push({ id: 'Pole #3 (3-Phase)', box: pBox, label: 'Pole #3' });
      const ringGeo = new THREE.RingGeometry(1.15, 1.45, 24);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#E0A92B',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.1;
      pg.add(ring);
      shedHighlights['Pole #3 (3-Phase)'] = {
        flashMat: { opacity: 0 }, // unused
        outline: ring,
        outlineMat: ringMat,
      };
    }

    utilityGroup.add(pg);
  });

  // 2 spans × 3 phases = 6 energized catenary wire segments (zero per-frame TubeGeometry allocation!)
  const WIRE_SEGMENTS = 10;
  const WIRE_RAD_SEGS = 5;
  const ENV_RAD_SEGS = 6;
  const wireData = [];
  const wireMat = new THREE.MeshBasicMaterial({ color: '#1F262A' });

  function buildStaticTubeData(points, radius, radialSegs) {
    const curve = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.TubeGeometry(curve, WIRE_SEGMENTS, radius, radialSegs, false);
    const pos = geo.attributes.position;
    const baseArr = new Float32Array(pos.array); // copy rest positions
    // Precompute sin(t * PI) sway weight for every vertex along the tube length
    const ringVerts = radialSegs + 1;
    const weights = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const segIdx = Math.floor(i / ringVerts);
      const t = Math.min(1, segIdx / WIRE_SEGMENTS);
      weights[i] = Math.sin(t * Math.PI);
    }
    return { geo, baseArr, weights };
  }

  for (let span = 0; span < 2; span++) {
    for (let phase = 0; phase < 3; phase++) {
      const p0 = wireAnchors[span][phase].clone();
      const p1 = wireAnchors[span + 1][phase].clone();
      const sag = 0.95 + phase * 0.04;
      const pts = [];
      for (let i = 0; i <= WIRE_SEGMENTS; i++) {
        const t = i / WIRE_SEGMENTS;
        const p = new THREE.Vector3().lerpVectors(p0, p1, t);
        p.y -= Math.sin(t * Math.PI) * sag;
        pts.push(p);
      }

      const wireTube = buildStaticTubeData(pts, 0.055, WIRE_RAD_SEGS);
      const wireMesh = new THREE.Mesh(wireTube.geo, wireMat);
      utilityGroup.add(wireMesh);

      const envMat = new THREE.MeshBasicMaterial({
        color: '#2FB7C4',
        transparent: true,
        opacity: 0.11,
        depthWrite: false,
      });
      const envTube = buildStaticTubeData(pts, 10 * SCENE_UNITS_PER_FT, ENV_RAD_SEGS);
      const envMesh = new THREE.Mesh(envTube.geo, envMat);
      utilityGroup.add(envMesh);

      wireData.push({
        p0,
        p1,
        sag,
        phase,
        span,
        pts,
        basePts: pts.map((pt) => pt.clone()),
        wireMesh,
        wireTube,
        envMesh,
        envTube,
        envMat,
        lastMadFt: 10,
      });
    }
  }
  baseGroup.add(utilityGroup);

  // =========================================================================
  // 6. CRAWLER CRANE ON TIMBER MATS (ARTICULATED LATTICE BOOM + LOADLINE)
  // =========================================================================
  const craneRoot = new THREE.Group();
  const craneBaseX = -4.2;
  const craneBaseZ = 7.4;
  const craneBaseY = 2.62; // sits cleanly atop pad
  craneRoot.position.set(craneBaseX, craneBaseY, craneBaseZ);
  scene.add(craneRoot);

  // Timber crane mats beneath crawler tracks
  const matDeck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.28, 6.2), darkTimberMat);
  matDeck.position.y = 0.14;
  matDeck.castShadow = true;
  matDeck.receiveShadow = true;
  craneRoot.add(matDeck);

  // Crawler tracks
  const trackMat = matteMat('#353A3E', 0.85, 0.22);
  [-2.05, 2.05].forEach((tx) => {
    const track = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.92, 5.2), trackMat);
    track.position.set(tx, 0.72, 0);
    track.castShadow = true;
    track.receiveShadow = true;
    craneRoot.add(track);
  });

  // Turntable ring
  const turntable = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.85, 0.45, 12), trackMat);
  turntable.position.y = 1.32;
  turntable.castShadow = true;
  craneRoot.add(turntable);

  // Swing group (rotates around Y axis; local -Z is forward boom direction)
  const swingGroup = new THREE.Group();
  swingGroup.position.y = 1.55;
  craneRoot.add(swingGroup);

  const yellowMat = matteMat('#E0A92B', 0.78, 0.15);
  const darkMetalMat = matteMat('#43494F', 0.76, 0.25);

  // Superstructure body / house
  const house = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.75, 4.4), yellowMat);
  house.position.set(0, 0.95, 0.55);
  house.castShadow = true;
  house.receiveShadow = true;
  swingGroup.add(house);

  // Operator cab (front-right side)
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.45, 1.55), matteMat('#D39C23', 0.76, 0.15));
  cab.position.set(1.18, 1.15, -1.05);
  cab.castShadow = true;
  swingGroup.add(cab);

  const cabGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.85, 0.08),
    matteMat('#6E97B0', 0.35, 0.2, { transparent: true, opacity: 0.78 })
  );
  cabGlass.position.set(1.18, 1.32, -1.84);
  swingGroup.add(cabGlass);

  // Heavy rear counterweight block
  const cwt = new THREE.Mesh(new THREE.BoxGeometry(3.55, 1.28, 1.45), darkMetalMat);
  cwt.position.set(0, 0.85, 3.25);
  cwt.castShadow = true;
  swingGroup.add(cwt);

  // A-Frame gantry behind boom
  const gantry = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.2, 0.28), yellowMat);
  gantry.position.set(-0.85, 2.7, 1.15);
  gantry.rotation.x = 0.25;
  swingGroup.add(gantry);
  const gantry2 = gantry.clone();
  gantry2.position.x = 0.85;
  swingGroup.add(gantry2);

  // Lattice Boom Pivot at front of superstructure
  const boomLengthFt = 64; // 32 scene units! Wait: scale check -> 32 units is tall/long and reaches right over poles
  const boomLenUnits = boomLengthFt * SCENE_UNITS_PER_FT; // 32.0 units
  const boomPivot = new THREE.Group();
  boomPivot.position.set(0, 1.05, -1.35);
  swingGroup.add(boomPivot);

  // Build crisp low-poly lattice boom (4 corner chords + cross lacings along local +Y -> rotated forward)
  const boomInner = new THREE.Group();
  // Rotate so boom inner +Y axis points along forward-up when boomAngle increases
  boomPivot.add(boomInner);

  const chordOffset = 0.42;
  const chordGeo = new THREE.BoxGeometry(0.14, boomLenUnits, 0.14);
  [
    [-chordOffset, -chordOffset],
    [chordOffset, -chordOffset],
    [-chordOffset, chordOffset],
    [chordOffset, chordOffset],
  ].forEach(([cx, cz]) => {
    const chord = new THREE.Mesh(chordGeo, yellowMat);
    chord.position.set(cx, boomLenUnits / 2, cz);
    chord.castShadow = true;
    boomInner.add(chord);
  });

  // Cross-bracing rings every 3.2 units
  const rungGeo = new THREE.BoxGeometry(chordOffset * 2, 0.1, 0.1);
  const sideRungGeo = new THREE.BoxGeometry(0.1, 0.1, chordOffset * 2);
  const rungCount = Math.floor(boomLenUnits / 3.2);
  for (let i = 1; i <= rungCount; i++) {
    const ry = i * 3.2;
    const rF = new THREE.Mesh(rungGeo, darkMetalMat);
    rF.position.set(0, ry, -chordOffset);
    boomInner.add(rF);
    const rB = rF.clone();
    rB.position.z = chordOffset;
    boomInner.add(rB);
    const rL = new THREE.Mesh(sideRungGeo, darkMetalMat);
    rL.position.set(-chordOffset, ry, 0);
    boomInner.add(rL);
    const rR = rL.clone();
    rR.position.x = chordOffset;
    boomInner.add(rR);
  }

  // Boom tip sheave head
  const boomTipLocal = new THREE.Vector3(0, boomLenUnits, 0);
  const tipHead = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 1.15), darkMetalMat);
  tipHead.position.copy(boomTipLocal);
  tipHead.castShadow = true;
  boomInner.add(tipHead);

  // Hoist cable + hook block + suspended prestressed concrete test pile
  const hoistCableGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -10, 0),
  ]);
  const hoistCableMat = new THREE.LineBasicMaterial({ color: '#1F2428' });
  const hoistCable = new THREE.Line(hoistCableGeo, hoistCableMat);
  scene.add(hoistCable);

  const hookGroup = new THREE.Group();
  const hookBlock = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 0.45), railOrangeMat);
  hookGroup.add(hookBlock);
  const suspendedPile = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.26, 8.2, 8),
    concCapMat
  );
  suspendedPile.rotation.z = Math.PI / 2;
  suspendedPile.position.y = -1.65;
  suspendedPile.castShadow = true;
  hookGroup.add(suspendedPile);
  scene.add(hookGroup);

  // Sling lines from hook block to pile
  const slingGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, -0.35, 0),
    new THREE.Vector3(-2.6, -1.55, 0),
    new THREE.Vector3(0, -0.35, 0),
    new THREE.Vector3(2.6, -1.55, 0),
  ]);
  const slingLines = new THREE.LineSegments(slingGeo, hoistCableMat);
  hookGroup.add(slingLines);

  // Swing Sweep Arc & Counterweight Tail Ring on the pad level
  const sweepGroup = new THREE.Group();
  sweepGroup.position.set(craneBaseX, craneBaseY + 0.06, craneBaseZ);
  const tailRingGeo = new THREE.RingGeometry(3.85, 4.1, 48);
  tailRingGeo.rotateX(-Math.PI / 2);
  const tailRing = new THREE.Mesh(
    tailRingGeo,
    new THREE.MeshBasicMaterial({ color: '#E0A92B', transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );
  sweepGroup.add(tailRing);

  const radiusRingMat = new THREE.MeshBasicMaterial({
    color: '#2FB7C4',
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  let radiusRing = new THREE.Mesh(
    new THREE.RingGeometry(15, 15.35, 32, 1, Math.PI / 2 - 0.62, 1.24).rotateX(-Math.PI / 2),
    radiusRingMat
  );
  sweepGroup.add(radiusRing);
  scene.add(sweepGroup);

  // =========================================================================
  // 7. SHORTEST-CLEARANCE MEASUREMENT LINE & ELECTRIC ARC VFX
  // =========================================================================
  const measureLineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(),
    new THREE.Vector3(),
  ]);
  const measureLineMat = new THREE.LineBasicMaterial({ color: '#2FB7C4', transparent: true, opacity: 0.85 });
  const measureLine = new THREE.Line(measureLineGeo, measureLineMat);
  scene.add(measureLine);

  const endMarkerGeo = new THREE.SphereGeometry(0.28, 10, 10);
  const markerMat = new THREE.MeshBasicMaterial({ color: '#2FB7C4' });
  const markerA = new THREE.Mesh(endMarkerGeo, markerMat);
  const markerB = new THREE.Mesh(endMarkerGeo, markerMat);
  scene.add(markerA, markerB);

  // Zero-allocation electric arc bolt built from reusable cylinder segments
  const ARC_PTS = 9;
  const ARC_SEGS = ARC_PTS - 1;
  const arcMat = new THREE.MeshBasicMaterial({
    color: '#FFF4A3',
    transparent: true,
    opacity: 0.95,
  });
  const arcSegGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.0, 5);
  const arcGroup = new THREE.Group();
  arcGroup.visible = false;
  const arcSegMeshes = [];
  for (let i = 0; i < ARC_SEGS; i++) {
    const seg = new THREE.Mesh(arcSegGeo, arcMat);
    arcGroup.add(seg);
    arcSegMeshes.push(seg);
  }
  scene.add(arcGroup);
  const arcScratch = Array.from({ length: ARC_PTS }, () => new THREE.Vector3());
  const _arcDir = new THREE.Vector3();
  const _arcMid = new THREE.Vector3();
  const _upY = new THREE.Vector3(0, 1, 0);

  // Scratch vectors for updates
  const _boomStart = new THREE.Vector3();
  const _boomTip = new THREE.Vector3();
  const _hookPos = new THREE.Vector3();
  const _pileA = new THREE.Vector3();
  const _pileB = new THREE.Vector3();
  const _cwtPos = new THREE.Vector3();
  const _houseFront = new THREE.Vector3();
  const _tmpPts = [];

  function rebuildRadiusRing(radiusUnits) {
    const clampedR = Math.min(20.0, radiusUnits);
    if (radiusRing.userData.radius === clampedR) return;
    radiusRing.geometry.dispose();
    // Focused swing sector arc (±35° around forward boom heading) so it stays neatly framed on the diorama
    radiusRing.geometry = new THREE.RingGeometry(
      Math.max(2.0, clampedR - 0.38),
      clampedR,
      32,
      1,
      Math.PI / 2 - 0.62,
      1.24
    );
    radiusRing.geometry.rotateX(-Math.PI / 2);
    radiusRing.userData.radius = clampedR;
  }

  // Pre-allocated scratch counter for low-overhead ambient animation
  let _waterTick = 0;
  let _ambientAccum = 0;
  let _lastTimeSec = 0;
  const _segBoom = { name: 'boom', start: new THREE.Vector3(), end: new THREE.Vector3() };
  const _segHoist = { name: 'hoist', start: new THREE.Vector3(), end: new THREE.Vector3() };
  const _segLoad = { name: 'load', start: new THREE.Vector3(), end: new THREE.Vector3() };
  const _segTail = { name: 'tail', start: new THREE.Vector3(), end: new THREE.Vector3() };
  const _craneSegments = [_segBoom, _segHoist, _segLoad, _segTail];
  const _wirePolylines = wireData.map((wd) => wd.pts);

  return {
    structureBoxes,
    update(state, timeSec) {
      const dt = Math.min(0.1, Math.max(0, timeSec - _lastTimeSec));
      _lastTimeSec = timeSec;
      _ambientAccum += dt;
      const updateAmbient = _ambientAccum >= 0.033; // ~30 Hz smooth upload for water/grass/wire buffers
      if (updateAmbient) _ambientAccum = 0;
      // 1. Update crane pad shift & articulated boom pose
      craneRoot.position.x = craneBaseX + state.padShiftFt * SCENE_UNITS_PER_FT;
      sweepGroup.position.x = craneRoot.position.x;

      // swingDeg = 0 points North (-Z) along trestle; +swing rotates clockwise toward East/SE poles
      const swingRad = THREE.MathUtils.degToRad(-state.swingDeg);
      swingGroup.rotation.y = swingRad;

      // boomAngleDeg is elevation above horizontal (0° = flat, 90° = vertical)
      // In boomInner local coords, +Y points straight up -> rotate around X by -(90 - boomAngle)
      const tiltFromVert = THREE.MathUtils.degToRad(90 - state.boomAngleDeg);
      boomInner.rotation.x = -tiltFromVert;

      craneRoot.updateMatrixWorld(true);

      boomPivot.getWorldPosition(_boomStart);
      _boomTip.copy(boomTipLocal);
      boomInner.localToWorld(_boomTip);

      // Hoist line drop + wind-driven pendulum sway
      const dropUnits = Math.min(11.5, Math.max(4.5, _boomTip.y - 6.8));
      const windFactor = state.windMph / 38;
      const swayX = Math.sin(timeSec * 1.45) * windFactor * 1.35 + windFactor * 0.65;
      const swayZ = Math.cos(timeSec * 1.1) * windFactor * 0.75;

      _hookPos.set(_boomTip.x + swayX, _boomTip.y - dropUnits, _boomTip.z + swayZ);
      hookGroup.position.copy(_hookPos);
      hookGroup.rotation.y = swingRad + Math.sin(timeSec * 0.7) * windFactor * 0.25;
      hookGroup.updateMatrixWorld(true);

      const hArr = hoistCableGeo.attributes.position.array;
      hArr[0] = _boomTip.x; hArr[1] = _boomTip.y; hArr[2] = _boomTip.z;
      hArr[3] = _hookPos.x; hArr[4] = _hookPos.y; hArr[5] = _hookPos.z;
      hoistCableGeo.attributes.position.needsUpdate = true;

      // Suspended pile endpoints
      _pileA.set(-4.1, -1.65, 0);
      _pileB.set(4.1, -1.65, 0);
      hookGroup.localToWorld(_pileA);
      hookGroup.localToWorld(_pileB);

      // Counterweight tail point for shed clash checks
      _cwtPos.set(0, 1.0, 3.8);
      swingGroup.localToWorld(_cwtPos);
      _houseFront.set(0, 1.0, 0.2);
      swingGroup.localToWorld(_houseFront);

      // Update working radius sector arc rotated to match boom swing heading
      const horizRadiusUnits = Math.hypot(_boomTip.x - craneRoot.position.x, _boomTip.z - craneRoot.position.z);
      rebuildRadiusRing(horizRadiusUnits);
      radiusRing.rotation.z = 0;
      radiusRing.rotation.y = swingRad;
      sweepGroup.visible = state.showSweep;

      // 2. Animate water ripples & coastal marsh grass breeze (~30 Hz buffer upload, visually silky smooth)
      const waveAmp = 0.05 + windFactor * 0.14;
      if (updateAmbient) {
        for (let i = 0; i < waterPos.count; i++) {
          const wx = waterPos.getX(i);
          const wz = waterPos.getZ(i);
          waterPos.setY(
            i,
            waterBaseY[i] +
              Math.sin(wx * 0.35 + timeSec * (1.2 + windFactor * 1.4)) * waveAmp +
              Math.cos(wz * 0.5 + timeSec * 1.0) * (waveAmp * 0.6)
          );
        }
        waterPos.needsUpdate = true;
        if ((_waterTick++ & 1) === 0) {
          waterGeo.computeVertexNormals();
        }

        for (let i = 0; i < grassSeeds.length; i++) {
          const gs = grassSeeds[i];
          dummy.position.set(gs.x, gs.y, gs.z);
          const lean = (0.08 + windFactor * 0.32) * Math.sin(timeSec * (1.8 + windFactor) + gs.phase);
          dummy.rotation.set(lean * 0.5, gs.phase, lean);
          dummy.scale.set(gs.s, gs.s, gs.s);
          dummy.updateMatrix();
          grassInst.setMatrixAt(i, dummy.matrix);
        }
        grassInst.instanceMatrix.needsUpdate = true;
      }

      // 3. Animate sagging 3-phase wires in-place (zero per-frame TubeGeometry allocation)
      const madUnits = state.madFt * SCENE_UNITS_PER_FT;

      for (let w = 0; w < wireData.length; w++) {
        const wd = wireData[w];
        const amp = 0.04 + windFactor * 0.42;
        const sway = Math.sin(timeSec * (1.5 + wd.phase * 0.18) + wd.span * 0.9) * amp;
        const dxSway = sway * 0.65;
        const dzSway = sway;

        // Rebuild MAD envelope geometry ONLY when the user changes voltage class (madFt)
        const madChanged = Math.abs(wd.lastMadFt - state.madFt) > 0.01;
        if (madChanged) {
          wd.envMesh.geometry.dispose();
          const newEnv = buildStaticTubeData(wd.basePts, madUnits, ENV_RAD_SEGS);
          wd.envTube = newEnv;
          wd.envMesh.geometry = newEnv.geo;
          wd.lastMadFt = state.madFt;
        }

        if (updateAmbient || madChanged) {
          for (let i = 0; i <= WIRE_SEGMENTS; i++) {
            const t = i / WIRE_SEGMENTS;
            const sinT = Math.sin(t * Math.PI);
            const p = wd.pts[i];
            p.copy(wd.basePts[i]);
            p.x += sinT * dxSway;
            p.z += sinT * dzSway;
          }

          const wAttr = wd.wireTube.geo.attributes.position;
          const wArr = wAttr.array;
          const wBase = wd.wireTube.baseArr;
          const wWt = wd.wireTube.weights;
          for (let i = 0; i < wWt.length; i++) {
            const wt = wWt[i];
            const idx = i * 3;
            wArr[idx] = wBase[idx] + wt * dxSway;
            wArr[idx + 2] = wBase[idx + 2] + wt * dzSway;
          }
          wAttr.needsUpdate = true;

          wd.envMesh.visible = state.showEnvelope;
          if (state.showEnvelope) {
            const eAttr = wd.envTube.geo.attributes.position;
            const eArr = eAttr.array;
            const eBase = wd.envTube.baseArr;
            const eWt = wd.envTube.weights;
            for (let i = 0; i < eWt.length; i++) {
              const wt = eWt[i];
              const idx = i * 3;
              eArr[idx] = eBase[idx] + wt * dxSway;
              eArr[idx + 2] = eBase[idx + 2] + wt * dzSway;
            }
            eAttr.needsUpdate = true;
          }
        } else {
          wd.envMesh.visible = state.showEnvelope;
        }
      }

      // 4. Return reused world-space segments & geometry info for clearance math (zero GC)
      _segBoom.start.copy(_boomStart);
      _segBoom.end.copy(_boomTip);
      _segHoist.start.copy(_boomTip);
      _segHoist.end.copy(_hookPos);
      _segLoad.start.copy(_pileA);
      _segLoad.end.copy(_pileB);
      _segTail.start.copy(_houseFront);
      _segTail.end.copy(_cwtPos);

      return {
        craneSegments: _craneSegments,
        wirePolylines: _wirePolylines,
        workingRadiusFt: horizRadiusUnits / SCENE_UNITS_PER_FT,
        tipHeightFt: (_boomTip.y - craneBaseY) / SCENE_UNITS_PER_FT,
      };
    },

    applyVisualStatus(result, state, timeSec) {
      const marginFt = result.minWireDistFt - state.madFt;
      const isEncroaching = !state.deenergized && marginFt < 0;
      const isCaution = !state.deenergized && marginFt >= 0 && marginFt < 5.0;

      // Color MAD envelopes & measurement indicator
      const hex = state.deenergized
        ? '#7A8C96'
        : isEncroaching
        ? '#E04232'
        : isCaution
        ? '#E0A92B'
        : '#2FB7C4';

      const targetColor = new THREE.Color(hex);

      wireData.forEach((wd, idx) => {
        wd.envMat.color.copy(targetColor);
        const isHot = !state.deenergized && isEncroaching && idx === result.closestWireIndex;
        wd.envMat.opacity = state.deenergized
          ? 0.06
          : isHot
          ? 0.24 + Math.sin(timeSec * 14) * 0.06
          : isCaution
          ? 0.14
          : 0.09;
      });

      // Update shortest-clearance line & markers
      const mArr = measureLineGeo.attributes.position.array;
      mArr[0] = result.closestCranePt.x;
      mArr[1] = result.closestCranePt.y;
      mArr[2] = result.closestCranePt.z;
      mArr[3] = result.closestWirePt.x;
      mArr[4] = result.closestWirePt.y;
      mArr[5] = result.closestWirePt.z;
      measureLineGeo.attributes.position.needsUpdate = true;
      measureLineMat.color.copy(targetColor);
      markerMat.color.copy(targetColor);
      markerA.position.copy(result.closestCranePt);
      markerB.position.copy(result.closestWirePt);

      // Electric arc crackle when energized and inside MAD (zero allocation!)
      const arcSpan = result.closestWirePt.distanceTo(result.closestCranePt);
      arcGroup.visible = isEncroaching && arcSpan > 0.08;
      if (arcGroup.visible) {
        const jAmp = Math.min(0.45, Math.max(0.14, arcSpan * 0.18));
        for (let i = 0; i < ARC_PTS; i++) {
          const t = i / (ARC_PTS - 1);
          arcScratch[i].lerpVectors(result.closestWirePt, result.closestCranePt, t);
          if (i > 0 && i < ARC_PTS - 1) {
            arcScratch[i].x += (Math.random() - 0.5) * jAmp;
            arcScratch[i].y += (Math.random() - 0.5) * jAmp;
            arcScratch[i].z += (Math.random() - 0.5) * jAmp;
          }
        }
        for (let i = 0; i < ARC_SEGS; i++) {
          const a = arcScratch[i];
          const b = arcScratch[i + 1];
          _arcDir.subVectors(b, a);
          const len = _arcDir.length();
          const seg = arcSegMeshes[i];
          _arcMid.addVectors(a, b).multiplyScalar(0.5);
          seg.position.copy(_arcMid);
          seg.scale.set(1, Math.max(0.05, len), 1);
          if (len > 1e-4) {
            _arcDir.divideScalar(len);
            seg.quaternion.setFromUnitVectors(_upY, _arcDir);
          }
        }
      }

      // RoW Shed & Pole #3 highlights
      Object.entries(shedHighlights).forEach(([id, hl]) => {
        hl.outline.visible = state.showShedBounds;
        const close = result.closestStructId === id && result.minStructDistFt < 8.0;
        const hit = result.closestStructId === id && result.minStructDistFt < 2.5;
        hl.outlineMat.color.set(hit ? '#E04232' : close ? '#E0A92B' : '#E0A92B');
        hl.outlineMat.opacity = close ? 0.95 : 0.55;
        if (hl.flashMat && typeof hl.flashMat.opacity === 'number') {
          hl.flashMat.opacity = hit ? 0.28 + Math.sin(timeSec * 12) * 0.1 : close ? 0.1 : 0;
        }
      });

      return { isEncroaching, isCaution };
    },
  };
}
