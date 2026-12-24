import { initLiveInsightCard } from './insightCard.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './style.css';

import { buildCoastalDiorama } from './sceneBuilder.js';
import { evaluateClearances } from './clearance.js';
import { VOLTAGE_PROFILES, formatLength, formatSpeed, formatSignedLength } from './units.js';
import { ShowcaseRecorder } from './recorder.js';

const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
const isMobileViewport = () => window.innerWidth <= 780;

// =========================================================================
// 1. STATE & PRESETS
// =========================================================================
const PRESETS = {
  trestle: { swingDeg: 18, boomAngleDeg: 58, padShiftFt: 0, windMph: 12, voltageKey: '12.5', deenergized: false },
  tight: { swingDeg: 92, boomAngleDeg: 50, padShiftFt: 2, windMph: 14, voltageKey: '12.5', deenergized: false },
  encroach: { swingDeg: 112, boomAngleDeg: 40, padShiftFt: 4, windMph: 30, voltageKey: '69', deenergized: false },
};

const state = {
  swingDeg: PRESETS.trestle.swingDeg,
  boomAngleDeg: PRESETS.trestle.boomAngleDeg,
  padShiftFt: PRESETS.trestle.padShiftFt,
  windMph: PRESETS.trestle.windMph,
  voltageKey: PRESETS.trestle.voltageKey,
  madFt: VOLTAGE_PROFILES[PRESETS.trestle.voltageKey].madFt,
  showEnvelope: true,
  showSweep: true,
  showShedBounds: true,
  deenergized: false,
  unitSystem: 'us',
};

// =========================================================================
// 2. RENDERER, SCENE & ORTHOGRAPHIC ISOMETRIC CAMERA
// =========================================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: false, // unlocks Metal/ANGLE fast swap-chain; recorder draws synchronously after render()
});
// Cap DPR to 1.5 so Retina Macs & phones stay razor sharp without 4x fragment fill overhead
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // only re-render shadows when crane pose changes
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

const BASE_FRUSTUM = 58;
function getEffectiveFrustum(aspect) {
  return aspect < 1 ? BASE_FRUSTUM / Math.max(0.62, aspect) : BASE_FRUSTUM;
}

const initAspect = window.innerWidth / window.innerHeight;
const initFrustum = getEffectiveFrustum(initAspect);
const camera = new THREE.OrthographicCamera(
  (-initFrustum * initAspect) / 2,
  (initFrustum * initAspect) / 2,
  initFrustum / 2,
  -initFrustum / 2,
  0.1,
  260
);
camera.position.set(46, 40, 48);

function updateFrustum(aspect) {
  const f = getEffectiveFrustum(aspect);
  camera.left = (-f * aspect) / 2;
  camera.right = (f * aspect) / 2;
  camera.top = f / 2;
  camera.bottom = -f / 2;
  camera.updateProjectionMatrix();
}

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.maxPolarAngle = Math.PI / 2.18;
controls.minPolarAngle = 0.25;
controls.minZoom = 0.65;
controls.maxZoom = 2.6;
controls.target.set(2.0, 6.2, 1.5);
controls.update();

// Build the Coastal Salt Marsh diorama
const elLoadingScreen = document.getElementById('loading-screen');
const elLoadingSub = document.getElementById('loading-sub');
if (elLoadingSub) elLoadingSub.textContent = 'Building coastal scene…';

const diorama = buildCoastalDiorama(scene, { isMobile: isCoarsePointer });

if (elLoadingSub) elLoadingSub.textContent = 'Compiling shaders…';
renderer.compile(scene, camera);

// Discreet click-to-minimize FPS pill
const fpsPill = document.getElementById('fps-pill');
const fpsDot = document.getElementById('fps-dot');
const fpsText = document.getElementById('fps-text');
fpsPill.addEventListener('click', () => {
  fpsPill.classList.toggle('is-minimized');
});

// =========================================================================
// 3. DOM BINDINGS & HUD HELPERS
// =========================================================================
const elStatusPill = document.getElementById('status-pill');
const elStatusText = document.getElementById('status-text');
const elMetricWire = document.getElementById('metric-wire-dist');
const elMetricMad = document.getElementById('metric-mad');
const elMetricRadius = document.getElementById('metric-radius');
const elMetricTipH = document.getElementById('metric-tip-h');
const elMetricShed = document.getElementById('metric-shed-dist');
const elAdvisory = document.getElementById('panel-advisory');

const ctrlSwing = document.getElementById('ctrl-swing');
const ctrlBoom = document.getElementById('ctrl-boom');
const ctrlPad = document.getElementById('ctrl-pad');
const ctrlWind = document.getElementById('ctrl-wind');
const ctrlVoltage = document.getElementById('ctrl-voltage');

const valSwing = document.getElementById('val-swing');
const valBoom = document.getElementById('val-boom');
const valPad = document.getElementById('val-pad');
const valWind = document.getElementById('val-wind');
const valVoltage = document.getElementById('val-voltage');

const chkEnvelope = document.getElementById('chk-envelope');
const chkSweep = document.getElementById('chk-sweep');
const chkShed = document.getElementById('chk-shed');
const chkDeenergize = document.getElementById('chk-deenergize');

const presetBtns = Array.from(document.querySelectorAll('.preset-btn'));
const unitBtns = Array.from(document.querySelectorAll('.unit-toggle button'));
const controlPanel = document.getElementById('control-panel');
const btnPanelToggle = document.getElementById('btn-panel-toggle');

// Collapse panel on small mobile screens so the 3D scene takes focus immediately
if (isMobileViewport()) {
  controlPanel.classList.add('is-collapsed');
  btnPanelToggle.setAttribute('aria-expanded', 'false');
}

btnPanelToggle.addEventListener('click', () => {
  const collapsed = controlPanel.classList.toggle('is-collapsed');
  btnPanelToggle.setAttribute('aria-expanded', String(!collapsed));
});

function syncControlReadouts() {
  valSwing.textContent = `${state.swingDeg}°`;
  valBoom.textContent = `${state.boomAngleDeg}°`;
  valPad.textContent = formatSignedLength(state.padShiftFt, state.unitSystem, 1);
  valWind.textContent = formatSpeed(state.windMph, state.unitSystem);
  valVoltage.textContent = VOLTAGE_PROFILES[state.voltageKey].label;
  elMetricMad.textContent = formatLength(state.madFt, state.unitSystem, 1);

  Array.from(ctrlVoltage.options).forEach((opt) => {
    const prof = VOLTAGE_PROFILES[opt.value];
    if (prof) {
      opt.textContent = `${prof.desc} — ${prof.label} (${formatLength(prof.madFt, state.unitSystem, state.unitSystem === 'si' ? 1 : 0)} ref)`;
    }
  });
}

function clearActivePreset() {
  presetBtns.forEach((b) => b.classList.remove('is-active'));
}

function applyPreset(name) {
  const p = PRESETS[name];
  if (!p) return;
  Object.assign(state, p);
  state.madFt = VOLTAGE_PROFILES[state.voltageKey].madFt;

  ctrlSwing.value = String(state.swingDeg);
  ctrlBoom.value = String(state.boomAngleDeg);
  ctrlPad.value = String(state.padShiftFt);
  ctrlWind.value = String(state.windMph);
  ctrlVoltage.value = state.voltageKey;
  chkDeenergize.checked = state.deenergized;

  presetBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.preset === name));
  renderer.shadowMap.needsUpdate = true;
  syncControlReadouts();
}

presetBtns.forEach((btn) => {
  btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
});

ctrlSwing.addEventListener('input', () => {
  state.swingDeg = Number(ctrlSwing.value);
  renderer.shadowMap.needsUpdate = true;
  clearActivePreset();
  syncControlReadouts();
});
ctrlBoom.addEventListener('input', () => {
  state.boomAngleDeg = Number(ctrlBoom.value);
  renderer.shadowMap.needsUpdate = true;
  clearActivePreset();
  syncControlReadouts();
});
ctrlPad.addEventListener('input', () => {
  state.padShiftFt = Number(ctrlPad.value);
  renderer.shadowMap.needsUpdate = true;
  clearActivePreset();
  syncControlReadouts();
});
ctrlWind.addEventListener('input', () => {
  state.windMph = Number(ctrlWind.value);
  clearActivePreset();
  syncControlReadouts();
});
ctrlVoltage.addEventListener('change', () => {
  state.voltageKey = ctrlVoltage.value;
  state.madFt = VOLTAGE_PROFILES[state.voltageKey].madFt;
  clearActivePreset();
  syncControlReadouts();
});

chkEnvelope.addEventListener('change', () => (state.showEnvelope = chkEnvelope.checked));
chkSweep.addEventListener('change', () => (state.showSweep = chkSweep.checked));
chkShed.addEventListener('change', () => (state.showShedBounds = chkShed.checked));
chkDeenergize.addEventListener('change', () => (state.deenergized = chkDeenergize.checked));

unitBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.unitSystem = btn.dataset.unit;
    unitBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    syncControlReadouts();
  });
});

syncControlReadouts();

// =========================================================================
// 4. DISCREET BUILT-IN VIDEO RECORDER (1:1 1080x1080 / 16:9 1920x1080)
// =========================================================================
const recordModal = document.getElementById('record-modal');
const recordBanner = document.getElementById('record-banner');
const recordStatusText = document.getElementById('record-status-text');
const mobileRecHint = document.getElementById('mobile-rec-hint');
const btnFooterRec = document.getElementById('btn-footer-rec');
const btnRecordClose = document.getElementById('btn-record-close');
const btnRecordCancel = document.getElementById('btn-record-cancel');
const btnRecordStart = document.getElementById('btn-record-start');
const btnRecordStop = document.getElementById('btn-record-stop');
const aspectBtns = Array.from(document.querySelectorAll('.aspect-btn'));
const resBtns = Array.from(document.querySelectorAll('.res-btn'));
const lblAspect1x1 = document.getElementById('lbl-aspect-1x1');
const lblAspect16x9 = document.getElementById('lbl-aspect-16x9');

let selectedAspect = '1:1';
let selectedRes = '1080p';
if (isCoarsePointer) mobileRecHint.hidden = false;

const recorder = new ShowcaseRecorder({
  renderer,
  onProgress(p) {
    recordStatusText.textContent = `Recording ${selectedAspect} ${selectedRes.toUpperCase()} orbit… ${Math.round(p * 100)}%`;
  },
  onComplete() {
    recordBanner.hidden = true;
  },
  onError(msg) {
    recordBanner.hidden = true;
    elAdvisory.textContent = msg;
  },
});

function syncAspectLabels() {
  const c1 = recorder.getPresetConfig('1:1', selectedRes);
  const c16 = recorder.getPresetConfig('16:9', selectedRes);
  lblAspect1x1.textContent = `${c1.w} × ${c1.h}`;
  lblAspect16x9.textContent = `${c16.w} × ${c16.h}`;
}
syncAspectLabels();

function openRecordModal() {
  if (recorder.recording) {
    recorder.stop({ camera, controls, updateFrustum });
    recordBanner.hidden = true;
    return;
  }
  recordModal.hidden = false;
}

function closeRecordModal() {
  recordModal.hidden = true;
}

aspectBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedAspect = btn.dataset.aspect;
    aspectBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
  });
});

resBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedRes = btn.dataset.res;
    resBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    syncAspectLabels();
  });
});

btnFooterRec?.addEventListener('click', openRecordModal);
btnRecordClose.addEventListener('click', closeRecordModal);
btnRecordCancel.addEventListener('click', closeRecordModal);
recordModal.addEventListener('click', (ev) => {
  if (ev.target === recordModal) closeRecordModal();
});

btnRecordStart.addEventListener('click', () => {
  closeRecordModal();
  recordBanner.hidden = false;
  recordStatusText.textContent = `Recording ${selectedAspect} ${selectedRes.toUpperCase()} orbit… 0%`;
  recorder.start({ aspectMode: selectedAspect, resMode: selectedRes, camera, controls, updateFrustum });
});

btnRecordStop.addEventListener('click', () => {
  recorder.stop({ camera, controls, updateFrustum });
  recordBanner.hidden = true;
});

window.addEventListener('keydown', (ev) => {
  if (ev.key === 'r' || ev.key === 'R') {
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    openRecordModal();
  } else if (ev.key === 'Escape' && !recordModal.hidden) {
    closeRecordModal();
  }
});

window.addEventListener('resize', () => {
  if (recorder.recording) return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  updateFrustum(w / h);
  if (!isMobileViewport() && controlPanel.classList.contains('is-collapsed')) {
    controlPanel.classList.remove('is-collapsed');
    btnPanelToggle.setAttribute('aria-expanded', 'true');
  }
});

// =========================================================================
// 5. MAIN ANIMATION LOOP
// =========================================================================
let lastHudTick = 0;
let fpsFrames = 0;
let fpsSampleStart = performance.now();
let warmupFrames = 0;
let latestTelemetry = {
  minWireDistFt: 25,
  minStructDistFt: 20,
  isEncroaching: false,
  isCaution: false,
};

function animate(nowMs) {
  requestAnimationFrame(animate);
  const timeSec = nowMs * 0.001;

  fpsFrames++;
  const fpsElapsed = nowMs - fpsSampleStart;
  if (fpsElapsed >= 500) {
    const fps = Math.round((fpsFrames * 1000) / fpsElapsed);
    fpsFrames = 0;
    fpsSampleStart = nowMs;
    fpsText.textContent = `${fps} FPS`;
    fpsDot.classList.toggle('is-warn', fps >= 30 && fps < 50);
    fpsDot.classList.toggle('is-low', fps < 30);
  }

  const frameData = diorama.update(state, timeSec);
  const evalRes = evaluateClearances(
    frameData.craneSegments,
    frameData.wirePolylines,
    diorama.structureBoxes
  );
  const status = diorama.applyVisualStatus(evalRes, state, timeSec);

  latestTelemetry = {
    minWireDistFt: evalRes.minWireDistFt,
    minStructDistFt: evalRes.minStructDistFt,
    isEncroaching: status.isEncroaching,
    isCaution: status.isCaution,
  };

  // Throttle DOM text updates (~12 Hz) for clean mobile performance
  if (nowMs - lastHudTick > 80) {
    lastHudTick = nowMs;
    elMetricWire.textContent = formatLength(evalRes.minWireDistFt, state.unitSystem, 1);
    elMetricRadius.textContent = formatLength(frameData.workingRadiusFt, state.unitSystem, 1);
    elMetricTipH.textContent = formatLength(frameData.tipHeightFt, state.unitSystem, 1);
    elMetricShed.textContent = formatLength(evalRes.minStructDistFt, state.unitSystem, 1);

    elStatusPill.classList.remove('is-clear', 'is-caution', 'is-danger', 'is-deenergized');
    if (state.deenergized) {
      elStatusPill.classList.add('is-deenergized');
      elStatusText.textContent = 'De-Energized (Verify Lockout)';
      elAdvisory.textContent =
        'Line modeled as de-energized. In the field, always confirm visual grounding and written utility owner clearance before work.';
    } else if (status.isEncroaching) {
      elStatusPill.classList.add('is-danger');
      elStatusText.textContent = 'MAD Encroachment';
      elAdvisory.textContent = `Boom/loadline is inside the ${formatLength(state.madFt, state.unitSystem)} conceptual reference zone. Coordinate stop-swing, relocation, or utility owner review.`;
    } else if (status.isCaution) {
      elStatusPill.classList.add('is-caution');
      elStatusText.textContent = 'Tight Clearance Margin';
      elAdvisory.textContent = `Approaching reference MAD threshold (${formatLength(evalRes.minWireDistFt, state.unitSystem)} vs ${formatLength(state.madFt, state.unitSystem)} ref). Wind sway can close the gap.`;
    } else if (evalRes.minStructDistFt < 3.0) {
      elStatusPill.classList.add('is-caution');
      elStatusText.textContent = `Near ${evalRes.closestStructId}`;
      elAdvisory.textContent = `Boom, load, or tail swing is within ${formatLength(evalRes.minStructDistFt, state.unitSystem)} of ${evalRes.closestStructId}. Review RoW staging & relocation plan.`;
    } else {
      elStatusPill.classList.add('is-clear');
      elStatusText.textContent = 'Clear of Reference Zone';
      elAdvisory.textContent =
        'Swing over the trestle remains outside the conceptual MAD envelope. Test higher wind gusts or SE quadrant swings to inspect clash risk.';
    }
  }

  if (recorder.recording) {
    recorder.tick({
      camera,
      controls,
      scene,
      state,
      telemetry: latestTelemetry,
      updateFrustum,
    });
  } else {
    controls.update();
    renderer.render(scene, camera);
  }

  // Smoothly dismiss loading screen after two warm-up frames
  if (warmupFrames < 3) {
    warmupFrames++;
    if (warmupFrames === 2 && elLoadingScreen) {
      elLoadingScreen.classList.add('is-hidden');
    }
  }
}

requestAnimationFrame(animate);

initLiveInsightCard();
