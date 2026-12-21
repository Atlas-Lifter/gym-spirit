// 포징 스튜디오 3D 무대 — GPT 포즈 그림에서 AI 로 읽은 3D 관절(pose3dData.js)로 실제 사람 3D 모형(MakeHuman, CC0)을 세운다
// 모형을 못 받으면 예전 근육질 인형(buildBody)으로 대신 보여 준다
// 드래그로 360° 돌리기, 두 손가락 확대, 심사위원 시점·옆·뒤·위, 3D 관절 각도와 시선 표시
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { W3D } from './data/pose3dData.js';
import { prepareRig, applyPose, captureBreath, breathe } from './lib/poseRig.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { dressModel, stageLights, setFlex, getFlex, flexNormal } from './lib/bodyLook.js';

// 힘을 주는 포즈(더블 바이셉스·랫 스프레드·사이드 체스트·복근 등)는 근육이 부풀어 오른다
const FLEXED = /_(fdb|bdb|fls|bls|side_chest|side_tri|abs|mm|vacuum)$/;

// 실제 사람 모형: 성별마다 한 번만 받아 두고 다시 쓴다
const MODEL = {};
const loadModel = (female) => {
  const key = female ? 'female' : 'male';
  if (!MODEL[key]) {
    // 모형은 Draco 로 압축돼 있다(남 1.5MB·여 1.8MB). 해독기는 /draco/ 에 둔다
    const draco = new DRACOLoader().setDecoderPath('/draco/');
    MODEL[key] = new GLTFLoader().setDRACOLoader(draco).loadAsync(`/posing/3d/${key}.glb?v=4`).then((g) => {
      const root = g.scene;
      dressModel(root);
      return { root, rig: prepareRig(root) };
    }).catch((e) => { delete MODEL[key]; throw e; });
  }
  return MODEL[key];
};
// 포즈를 잡은 모형의 뼈 위치로 각도 표시용 관절을 만든다
const rigJoints = (rig) => {
  const P = (n) => rig.B[n].getWorldPosition(new THREE.Vector3());
  const J = {};
  ['l', 'r'].forEach((s) => {
    J[s + 'Sh'] = P('upperarm_' + s); J[s + 'El'] = P('lowerarm_' + s); J[s + 'Wr'] = P('hand_' + s);
    J[s + 'Hip'] = P('thigh_' + s); J[s + 'Knee'] = P('calf_' + s); J[s + 'Ank'] = P('foot_' + s);
  });
  const head = P('head').add(new THREE.Vector3(0, 0.09, 0).applyQuaternion(rig.B.head.getWorldQuaternion(new THREE.Quaternion())));
  const face = new THREE.Vector3(0, 0, 1).applyQuaternion(rig.rest.head.wq.clone().invert()).applyQuaternion(rig.B.head.getWorldQuaternion(new THREE.Quaternion()));
  J.nose = head.clone().addScaledVector(face, 0.1);
  return { J, head, fwd: face };
};

export const has3DPose = (id) => !!W3D[id];
const GOLD = '#f5b70a';

// ---------- 관절 정리 ----------
const SWAP = (k) => (k[0] === 'l' ? 'r' + k.slice(1) : k[0] === 'r' ? 'l' + k.slice(1) : k);
export const joints = (id, view) => {
  const raw = W3D[id];
  const J = {}; const V = {};
  Object.entries(raw).forEach(([k, [x, y, z, v]]) => {
    // 뒤돌아선 그림도 MediaPipe 가 왼쪽·오른쪽을 몸 기준으로 바르게 읽는다(왼어깨가 화면 왼쪽, 코가 귀보다 뒤).
    // 예전엔 이름을 바꿔서 뒤 포즈가 심사위원을 보고 섰다. 혹시 거꾸로 읽힌 그림만 바로잡는다
    const flip = view === 'back' ? raw.lSh[0] > raw.rSh[0] : view === 'front' && raw.lSh[0] < raw.rSh[0];
    const key = flip && k !== 'nose' ? SWAP(k) : k;
    J[key] = new THREE.Vector3(x / 1000, -y / 1000, -z / 1000); V[key] = v / 9;
  });
  const minY = Math.min(J.lHeel.y, J.rHeel.y, J.lToe.y, J.rToe.y, J.lAnk.y, J.rAnk.y);
  Object.values(J).forEach(p => { p.y -= minY - 0.02; });
  // 머리 뒤로 깍지 낀 손(복근 포즈 등)처럼 안 보이는 손목은 머리 뒤에 둔다
  const up = new THREE.Vector3(0, 1, 0);
  const left = J.lSh.clone().sub(J.rSh).normalize();
  const fwd = new THREE.Vector3().crossVectors(left, up).normalize();
  const head = J.lEar.clone().add(J.rEar).multiplyScalar(0.5);
  const behind = {};
  Object.defineProperty(J, 'behind', { value: behind, enumerable: false });
  ['l', 'r'].forEach(s => {
    if (V[s + 'Wr'] < 0.3 && J[s + 'El'].y > J[s + 'Sh'].y) {
      behind[s] = true;
      const side = s === 'l' ? 1 : -1;
      const p = head.clone().addScaledVector(fwd, -0.1).addScaledVector(left, side * 0.04);
      ['Wr', 'Idx', 'Pinky', 'Thumb'].forEach(n => J[s + n].copy(p));
    }
  });
  return { J, V, fwd, left, head };
};

// ---------- 몸 만들기 ----------
const limb = (a, b, prof, mat) => {
  const len = a.distanceTo(b);
  const pts = prof.map(([t, r]) => new THREE.Vector2(r, t * len));
  const g = new THREE.LatheGeometry(pts, 20);
  const m = new THREE.Mesh(g, mat);
  m.position.copy(a);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  m.castShadow = true;
  return m;
};
const ball = (p, r, mat, s = [1, 1, 1]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mat); m.position.copy(p); m.scale.set(...s); m.castShadow = true; return m; };

// 몸통: 골반~어깨 사이를 타원 단면으로 이어 붙임(옆구리 V자, 가슴, 엉덩이)
const torso = (J, female, skin, suit) => {
  const hipM = J.lHip.clone().add(J.rHip).multiplyScalar(0.5);
  const shM = J.lSh.clone().add(J.rSh).multiplyScalar(0.5);
  const hipL = J.lHip.clone().sub(J.rHip).normalize();
  const shL = J.lSh.clone().sub(J.rSh).normalize();
  const shHalf = J.lSh.distanceTo(J.rSh) / 2; const hipHalf = J.lHip.distanceTo(J.rHip) / 2;
  const k = female ? 0.86 : 1;
  // t, 반폭, 앞 두께, 뒤 두께, 옷(0 피부 · 1 옷)
  const S = female ? [
    [-0.1, hipHalf * 1.7, 0.08, 0.12, 1], [0.08, hipHalf * 1.75, 0.09, 0.12, 1], [0.16, hipHalf * 1.55, 0.09, 0.1, 0],
    [0.36, shHalf * 0.66, 0.085, 0.08, 0], [0.58, shHalf * 0.85, 0.095, 0.085, 0], [0.7, shHalf * 0.92, 0.12, 0.09, 1],
    [0.82, shHalf * 0.95, 0.12, 0.09, 1], [0.93, shHalf * 0.88, 0.085, 0.075, 0], [1.0, shHalf * 0.5, 0.055, 0.055, 0], [1.03, 0.045, 0.04, 0.04, 0],
  ] : [
    [-0.1, hipHalf * 1.55, 0.09, 0.12, 1], [0.08, hipHalf * 1.6, 0.1, 0.12, 1], [0.15, hipHalf * 1.5, 0.1, 0.1, 0],
    [0.34, shHalf * 0.62, 0.1, 0.09, 0], [0.56, shHalf * 0.95, 0.11, 0.1, 0], [0.7, shHalf * 1.12, 0.13, 0.11, 0],
    [0.84, shHalf * 1.0, 0.135, 0.11, 0], [0.94, shHalf * 0.9, 0.1, 0.095, 0], [1.0, shHalf * 0.55, 0.065, 0.065, 0], [1.04, 0.05, 0.045, 0.045, 0],
  ];
  const R = 48; const N = 32; const DEPTH = 0.78; const pos = []; const col = []; const idx = [];
  const cSkin = new THREE.Color(skin); const cSuit = new THREE.Color(suit);
  // 단면값을 직선으로 이은 뒤 여러 번 고르게 다듬어 띠 자국 없애기
  const T0 = S[0][0]; const T1 = S[S.length - 1][0];
  const rows = [];
  for (let r = 0; r <= R; r += 1) {
    const t = T0 + (T1 - T0) * (r / R);
    let i = 0; while (i < S.length - 2 && t > S[i + 1][0]) i += 1;
    const u = Math.min(1, Math.max(0, (t - S[i][0]) / (S[i + 1][0] - S[i][0])));
    rows.push({ t, v: [1, 2, 3].map(n => S[i][n] + (S[i + 1][n] - S[i][n]) * u), cloth: u < 0.5 ? S[i][4] : S[i + 1][4] });
  }
  for (let pass = 0; pass < 6; pass += 1) {
    const prev = rows.map(r => r.v.slice());
    for (let r = 1; r < R; r += 1) rows[r].v = prev[r].map((v, n) => (prev[r - 1][n] + 2 * v + prev[r + 1][n]) / 4);
  }
  const up = shM.clone().sub(hipM).normalize();
  rows.forEach(({ t, v: [hw, df, db], cloth }) => {
    const c = hipM.clone().lerp(shM, t);
    const l = hipL.clone().lerp(shL, Math.min(1, Math.max(0, t))).normalize();
    l.addScaledVector(up, -l.dot(up)).normalize();
    const f = new THREE.Vector3().crossVectors(l, up).normalize();
    for (let n = 0; n < N; n += 1) {
      const a = (n / N) * Math.PI * 2; const cs = Math.cos(a); const sn = Math.sin(a);
      const x = Math.sign(cs) * Math.abs(cs) ** 0.8 * hw * k; const z = Math.sign(sn) * Math.abs(sn) ** 0.9 * (sn > 0 ? df : db) * k * DEPTH;
      const p = c.clone().addScaledVector(l, x).addScaledVector(f, z);
      pos.push(p.x, p.y, p.z);
      const cc = cloth ? cSuit : cSkin; col.push(cc.r, cc.g, cc.b);
    }
  });
  for (let r = 0; r < R; r += 1) for (let n = 0; n < N; n += 1) {
    const a = r * N + n; const b = r * N + ((n + 1) % N); const c2 = a + N; const d = b + N;
    idx.push(a, c2, b, b, c2, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
};

const buildBody = (J, female) => {
  const skin = female ? '#c88a5c' : '#b0703f'; const suit = female ? '#1f2937' : '#111111';
  const mat = new THREE.MeshPhysicalMaterial({ color: skin, roughness: 0.38, metalness: 0.02, clearcoat: 0.55, clearcoatRoughness: 0.32 });
  const tm = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.32 });
  const g = new THREE.Group();
  const s = female ? 0.82 : 1;
  const P = (prof) => prof.map(([t, r]) => [t, r * s]);
  const tor = new THREE.Mesh(torso(J, female, skin, suit), tm); tor.castShadow = true; g.add(tor);
  // 몸통 위 근육 덩어리(승모근·엉덩이)
  const hipM0 = J.lHip.clone().add(J.rHip).multiplyScalar(0.5); const shM0 = J.lSh.clone().add(J.rSh).multiplyScalar(0.5);
  const up0 = shM0.clone().sub(hipM0).normalize();
  const fr = (t, x, z) => {
    const l = J.rHip.clone().sub(J.lHip).normalize().negate().lerp(J.lSh.clone().sub(J.rSh).normalize(), Math.min(1, Math.max(0, t))).normalize();
    l.addScaledVector(up0, -l.dot(up0)).normalize();
    const f = new THREE.Vector3().crossVectors(l, up0).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(l, up0, f));
    return { p: hipM0.clone().lerp(shM0, t).addScaledVector(l, x).addScaledVector(f, z), q };
  };
  const blob = (t, x, z, r, sc, m = mat) => { const { p, q } = fr(t, x, z); const b2 = ball(p, r, m, sc); b2.quaternion.copy(q); g.add(b2); };
  const shH = J.lSh.distanceTo(J.rSh) / 2; const hipH = J.lHip.distanceTo(J.rHip) / 2;
  const suitM = new THREE.MeshPhysicalMaterial({ color: suit, roughness: 0.5, clearcoat: 0.3 });
  [-1, 1].forEach(sd => {
    blob(0.98, sd * shH * 0.42, -0.02, 0.06 * s, [1.25, 0.75, 0.95]);
    blob(0.02, sd * hipH * 0.72, -0.075, 0.085 * (female ? 1.05 : 1), [1, 1, 0.8], suitM);
  });
  ['l', 'r'].forEach(side => {
    const j = (n) => J[side + n];
    g.add(limb(j('Sh'), j('El'), P([[0, 0.05], [0.12, 0.062], [0.5, 0.07], [0.8, 0.058], [1, 0.044]]), mat));
    g.add(limb(j('El'), j('Wr'), P([[0, 0.045], [0.22, 0.054], [0.6, 0.04], [1, 0.028]]), mat));
    g.add(limb(j('Hip'), j('Knee'), P([[0, 0.092], [0.3, 0.1], [0.72, 0.082], [1, 0.056]]), mat));
    g.add(limb(j('Knee'), j('Ank'), P([[0, 0.052], [0.25, 0.064], [0.55, 0.048], [1, 0.03]]), mat));
    g.add(ball(j('El'), 0.044 * s, mat)); g.add(ball(j('Knee'), 0.056 * s, mat)); g.add(ball(j('Hip'), 0.09 * s, mat));
    // 어깨(삼각근)
    const out = J.lSh.clone().sub(J.rSh).normalize().multiplyScalar(side === 'l' ? 0.015 : -0.015);
    g.add(ball(j('Sh').clone().add(out), 0.072 * s, mat, [1, 0.95, 1]));
    // 손(주먹)
    const hand = j('Wr').clone().add(j('Idx')).add(j('Pinky')).multiplyScalar(1 / 3);
    g.add(limb(j('Wr'), hand, [[0, 0.03], [0.6, 0.038], [1, 0.02]], mat));
    // 발
    g.add(limb(j('Heel'), j('Toe'), [[0, 0.03], [0.3, 0.038], [0.85, 0.032], [1, 0.012]], mat));
    g.add(limb(j('Ank'), j('Heel'), [[0, 0.03], [1, 0.03]], mat));
  });
  // 목과 머리
  const shM = J.lSh.clone().add(J.rSh).multiplyScalar(0.5);
  const head = J.lEar.clone().add(J.rEar).multiplyScalar(0.5);
  const face = J.nose.clone().sub(head); face.y = 0; if (face.lengthSq()) face.normalize();
  const hc = head.clone().addScaledVector(face, 0.015).add(new THREE.Vector3(0, 0.02, 0));
  g.add(limb(shM.clone().add(new THREE.Vector3(0, 0.02, 0)), hc, P([[0, 0.07], [0.5, 0.058], [1, 0.055]]), mat));
  g.add(ball(hc, 0.1 * (female ? 0.93 : 1), mat, [0.88, 1.08, 1]));
  // 머리카락(위쪽 덮개)
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.104 * (female ? 0.93 : 1), 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), new THREE.MeshStandardMaterial({ color: '#16110d', roughness: 0.8 }));
  hair.position.copy(hc); hair.scale.set(0.9, 1.08, 1.02); g.add(hair);
  // 코 끝(바라보는 방향 표시)
  g.add(ball(hc.clone().addScaledVector(face, 0.095).add(new THREE.Vector3(0, -0.01, 0)), 0.018, mat));
  return g;
};

// ---------- 각도·시선 표시 ----------
const label = (text, color = '#111') => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = GOLD; x.beginPath(); x.roundRect(4, 8, 120, 48, 14); x.fill();
  x.fillStyle = color; x.font = '900 32px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 64, 33);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, sizeAttenuation: false }));
  sp.scale.set(0.064, 0.032, 1); sp.renderOrder = 20;
  return sp;
};
const ANG = [['lEl', 'lSh', 'lWr', '왼 팔꿈치', 1], ['rEl', 'rSh', 'rWr', '오른 팔꿈치', 1], ['lSh', 'lEl', 'lHip', '왼 어깨', 0], ['rSh', 'rEl', 'rHip', '오른 어깨', 0],
  ['lKnee', 'lHip', 'lAnk', '왼 무릎', 1], ['rKnee', 'rHip', 'rAnk', '오른 무릎', 1]];
export const angles3D = (id, view) => {
  const { J } = joints(id, view);
  return ANG.map(([c, a, b, name]) => ({ key: c, name, deg: Math.round(J[a].clone().sub(J[c]).angleTo(J[b].clone().sub(J[c])) * 180 / Math.PI) }));
};
const buildMarks = (J, fwd0, head) => {
  // 시선은 얼굴(코) 방향
  const fwd = J.nose.clone().sub(head); fwd.y *= 0.4; if (fwd.lengthSq() < 1e-6) fwd.copy(fwd0); fwd.normalize();
  const g = new THREE.Group();
  const line = new THREE.LineBasicMaterial({ color: GOLD, depthTest: false, transparent: true });
  ANG.forEach(([c, a, b, , tag]) => {
    const o = J[c]; const u = J[a].clone().sub(o).normalize(); const v = J[b].clone().sub(o).normalize();
    const ang = u.angleTo(v); const n = new THREE.Vector3().crossVectors(u, v).normalize();
    const pts = []; for (let i = 0; i <= 24; i += 1) pts.push(o.clone().add(u.clone().applyAxisAngle(n, (ang * i) / 24).multiplyScalar(0.085)));
    const arc = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), line); arc.renderOrder = 19; g.add(arc);
    [u, v].forEach(d => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([o, o.clone().addScaledVector(d, 0.12)]), line); l.renderOrder = 19; g.add(l); });
    const mid = u.clone().add(v).normalize(); if (!mid.lengthSq()) mid.copy(n);
    if (tag) { const sp = label(`${Math.round(ang * 180 / Math.PI)}°`); sp.position.copy(o.clone().addScaledVector(mid, 0.13)); g.add(sp); }
  });
  // 시선: 머리에서 앞으로 점선
  const gaze = new THREE.Line(new THREE.BufferGeometry().setFromPoints([head, head.clone().addScaledVector(fwd, 0.6)]), new THREE.LineDashedMaterial({ color: '#60a5fa', dashSize: 0.03, gapSize: 0.02, depthTest: false }));
  gaze.computeLineDistances(); gaze.renderOrder = 19; g.add(gaze);
  return g;
};

// ---------- 화면 ----------
const VIEWS = [['judge', '심사위원'], ['left', '왼쪽'], ['right', '오른쪽'], ['back', '뒤'], ['top', '위']];
export default function PoseStage3D({ id, view = 'front', female = false, height = 470 }) {
  const box = useRef(null); const api = useRef({});
  const [marks, setMarks] = useState(true);
  const [spin, setSpin] = useState(false);
  const [err, setErr] = useState(false);

  useEffect(() => {
    const el = box.current; let alive = true;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setErr(true); return undefined; }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(el.clientWidth, height);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.touchAction = 'none';
    el.appendChild(renderer.domElement);
    // 컴퓨터: 마우스 휠은 화면 스크롤, 트랙패드 확대·Ctrl+휠일 때만 3D 확대
    const wheel = (e) => { if (!e.ctrlKey) e.stopPropagation(); };
    el.addEventListener('wheel', wheel, { capture: true });
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(32, el.clientWidth / height, 0.05, 30);
    // 무대 조명: 위 스포트 + 양옆 금빛 테두리 + 앞 보조광 + 은은한 반사 환경
    const stage = stageLights(scene, renderer);
    // 무대 바닥
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    const gr = x.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, '#3a2f22'); gr.addColorStop(0.55, '#1b1713'); gr.addColorStop(1, 'rgba(10,10,10,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(2.2, 64), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c), transparent: true, roughness: 0.6 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.64, 64), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.5 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002; scene.add(ring);
    // 심사위원 쪽 표시
    const judge = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 3), new THREE.MeshBasicMaterial({ color: GOLD }));
    judge.rotation.x = Math.PI / 2; judge.position.set(0, 0.005, 0.78); scene.add(judge);

    const ctl = new OrbitControls(cam, renderer.domElement);
    ctl.enableDamping = true; ctl.enablePan = false; ctl.minDistance = 1.2; ctl.maxDistance = 7; ctl.maxPolarAngle = Math.PI * 0.62;
    ctl.autoRotateSpeed = 2.2;
    // 맞닿는 곳 그늘(GTAO): 팔과 옆구리, 손과 머리, 발과 바닥 사이. 화면이 버벅이면 저절로 끈다
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(renderer, rt);
    composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(el.clientWidth, height);
    composer.addPass(new RenderPass(scene, cam));
    const gtao = new GTAOPass(scene, cam, el.clientWidth, height);
    gtao.updateGtaoMaterial({ radius: 0.14, distanceExponent: 1.5, thickness: 1, scale: 1.2, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 1, rings: 2, samples: 12 });
    gtao.blendIntensity = 0.8;
    // 각도 글씨·선은 그늘 계산에서 뺀다
    const ov = gtao.overrideVisibility.bind(gtao);
    gtao.overrideVisibility = () => { ov(); scene.traverse((o) => { if (o.isSprite || o.userData.noAO) o.visible = false; }); };
    composer.addPass(gtao); composer.addPass(new OutputPass());
    const fx = { on: true, avg: 1 / 60, n: 0 };
    const ro = new ResizeObserver(() => { const w = el.clientWidth; renderer.setSize(w, height); composer.setSize(w, height); cam.aspect = w / height; cam.updateProjectionMatrix(); });
    ro.observe(el);
    // 숨쉬기(약 4.5초에 한 번). 움직임 줄이기 설정이면 멈춘다
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let last = 0;
    const loop = (ms) => {
      if (!alive) return;
      const dt = last ? Math.min(0.25, (ms - last) / 1000) : 1 / 60; last = ms;
      const a = api.current;
      if (a.breathRig && !still) breathe(a.breathRig, Math.sin((ms / 1000) * Math.PI * 2 / 4.5));
      // 근육 펌핑: 약 1초에 걸쳐 목표 힘까지
      if (a.flexModel) {
        const f = getFlex(a.flexModel); const t = still ? a.flexTarget : f + (a.flexTarget - f) * Math.min(1, dt * 3);
        if (Math.abs(t - f) > 0.001) { setFlex(a.flexModel, t); flexNormal(a.flexModel, t); }
      }
      ctl.update();
      if (fx.on) {
        composer.render();
        // 화면이 보이는 동안 평균 30fps 아래로 떨어지면 그늘 효과를 끈다
        if (document.visibilityState === 'visible' && dt < 0.2) {
          fx.avg = fx.avg * 0.95 + dt * 0.05; fx.n += 1;
          if (fx.n > 120 && fx.avg > 1 / 30) fx.on = false;
        }
      } else renderer.render(scene, cam);
      requestAnimationFrame(loop);
    };
    api.current = { scene, cam, ctl, renderer, fx };
    if (import.meta.env.DEV) window.__stage3d = api.current;
    requestAnimationFrame(loop);
    return () => {
      alive = false; ro.disconnect(); ctl.dispose(); el.removeEventListener('wheel', wheel, { capture: true });
      const b = api.current.body; if (b?.userData.model) b.remove(b.userData.model);
      scene.traverse(o => { o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach(m => { m.map?.dispose(); m.dispose(); }); });
      gtao.dispose(); composer.dispose(); rt.dispose();
      stage.env.dispose(); renderer.dispose(); el.removeChild(renderer.domElement);
    };
  }, [height]);

  const go = (v) => {
    const a = api.current; if (!a.cam) return;
    const h = a.body?.userData.h || 1.75; const t = new THREE.Vector3(0, h * 0.52, 0);
    const p = { judge: [0, 0.45, 4.2], left: [4.2, 0.5, 0], right: [-4.2, 0.5, 0], back: [0, 0.5, -4.2], top: [0.01, 4.2, 1.2] }[v];
    a.ctl.target.copy(t); a.cam.position.set(p[0], h * p[1] + (v === 'top' ? 0 : 0.35), p[2]); a.ctl.update();
  };

  // 포즈가 바뀌면 모형 다시 세우기
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const a = api.current; if (!a.scene || !W3D[id]) return undefined;
    let stale = false;
    const clear = () => {
      if (a.body) {
        a.scene.remove(a.body);
        // 받아 둔 실제 모형은 다음에 다시 쓰니 지우지 않는다
        if (!a.body.userData.model) a.body.traverse(o => { o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach(m => { m.map?.dispose(); m.dispose(); }); });
        else a.body.remove(a.body.userData.model);
      }
      a.body = null;
    };
    const place = (root, mk, model) => {
      clear();
      if (model) root.userData.model = model;
      a.scene.add(root); a.body = root; a.mk = mk; mk.visible = marks;
      go('judge');
    };
    const { J, fwd, head } = joints(id, view);
    setLoading(true);
    loadModel(female).then(({ root: model, rig }) => {
      a.flexModel = null;
      if (stale) return;
      // 보디빌딩·클래식은 주먹, 피지크·비키니·피규어·웰니스는 손을 펴거나 살짝 쥔다
      a.breathRig = null;
      applyPose(rig, J, model, { fist: /^(bb|cl)_/.test(id) ? 1 : 0.3 });
      captureBreath(rig);
      const pel = rig.B.pelvis.getWorldPosition(new THREE.Vector3());
      const r = rigJoints(rig);
      const root = new THREE.Group(); root.add(model);
      const mk = buildMarks(r.J, r.fwd, r.head); root.add(mk);
      root.position.set(-pel.x, 0, -pel.z);
      root.userData.h = rig.B.head.getWorldPosition(new THREE.Vector3()).y + 0.12;
      place(root, mk, model); setLoading(false);
      a.breathRig = rig;
      // 새 포즈마다 힘이 빠진 상태에서 시작해 서서히 펌핑
      setFlex(model, 0); flexNormal(model, 0); a.flexModel = model; a.flexTarget = FLEXED.test(id) ? 1 : 0;
    }).catch(() => {
      if (stale) return;
      // 모형을 못 받으면 예전 인형으로
      a.breathRig = null;
      const body = buildBody(J, female);
      const hipM = J.lHip.clone().add(J.rHip).multiplyScalar(0.5);
      const root = new THREE.Group(); root.add(body);
      const mk = buildMarks(J, fwd, head); root.add(mk);
      root.position.set(-hipM.x, 0, -hipM.z);
      root.userData.h = new THREE.Box3().setFromObject(body).max.y;
      place(root, mk, null); setLoading(false);
    });
    return () => { stale = true; };
  }, [id, view, female]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (api.current.mk) api.current.mk.visible = marks; }, [marks]);
  useEffect(() => { if (api.current.ctl) api.current.ctl.autoRotate = spin; }, [spin]);

  if (err || !W3D[id]) return <div className="h-full flex items-center justify-center text-xs font-bold text-neutral-500">3D 를 표시할 수 없어요</div>;
  const pill = 'px-2.5 py-1.5 rounded-lg text-[11px] font-black';
  return (
    <div className="relative" style={{ height }}>
      <div ref={box} className="w-full h-full" />
      {loading && <div className="absolute inset-0 flex items-center justify-center pointer-events-none"><span className="text-[11px] font-bold text-neutral-300 bg-black/50 px-3 py-1.5 rounded-full">3D 선수 모형 불러오는 중…</span></div>}
      <div className="absolute top-3 left-3 right-3 flex justify-between items-start pointer-events-none">
        <span className="text-[10px] font-bold text-neutral-400 bg-black/40 px-2 py-1 rounded-md">드래그로 돌리기 · 두 손가락 확대</span>
        <div className="flex gap-1 pointer-events-auto">
          <button onClick={() => setMarks(m => !m)} className={`${pill} ${marks ? 'text-neutral-950' : 'bg-white/10 text-neutral-300'}`} style={marks ? { background: GOLD } : undefined}>각도·시선</button>
          <button onClick={() => setSpin(s => !s)} className={`${pill} ${spin ? 'bg-white text-neutral-950' : 'bg-white/10 text-neutral-300'}`}>회전</button>
        </div>
      </div>
      <div className="absolute bottom-3 left-3 right-3 flex justify-center">
        <div className="flex gap-0.5 bg-black/55 backdrop-blur p-1 rounded-xl">{VIEWS.map(([v, l]) => <button key={v} onClick={() => { setSpin(false); go(v); }} className={`${pill} text-neutral-200 active:bg-white/15`}>{l}</button>)}</div>
      </div>
    </div>
  );
}
