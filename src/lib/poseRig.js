// 실제 사람 3D 모형(MakeHuman, game_engine 뼈대)을 대회 포즈 관절 위치(J)에 맞춰 세운다.
// 뼈마다 "쉬는 자세에서의 방향·기준축"을 "목표 방향·기준축"으로 돌리는 회전을 구해, 부모부터 차례로 적용한다.
import * as THREE from 'three';

const v3 = () => new THREE.Vector3();
const mid = (a, b) => a.clone().add(b).multiplyScalar(0.5);
const dir = (a, b) => b.clone().sub(a).normalize();

// (d1, r1) 틀을 (d2, r2) 틀로 보내는 회전
const basis = (d, r) => {
  const y = d.clone().normalize();
  const x = r.clone().addScaledVector(y, -r.dot(y));
  if (x.lengthSq() < 1e-8) x.set(1, 0, 0).addScaledVector(y, -y.x);
  x.normalize();
  const z = v3().crossVectors(x, y);
  return new THREE.Matrix4().makeBasis(x, y, z);
};
const frameDelta = (d1, r1, d2, r2) => {
  const m1 = basis(d1, r1); const m2 = basis(d2, r2);
  return new THREE.Quaternion().setFromRotationMatrix(m2.multiply(m1.transpose()));
};

// 한 번만: 쉬는 자세의 뼈 위치·회전을 기억
export function prepareRig(root) {
  const B = {};
  root.traverse(o => { if (o.isBone) B[o.name] = o; });
  root.updateMatrixWorld(true);
  const rest = {};
  Object.entries(B).forEach(([n, b]) => {
    rest[n] = { q: b.quaternion.clone(), wq: b.getWorldQuaternion(new THREE.Quaternion()), p: b.getWorldPosition(v3()) };
  });
  const P = (n) => rest[n].p;
  const side = (s) => {
    const sh = P('upperarm_' + s), el = P('lowerarm_' + s), wr = P('hand_' + s);
    const up = dir(sh, el), lo = dir(el, wr);
    const n = v3().crossVectors(up, lo).normalize();
    const hip = P('thigh_' + s), kn = P('calf_' + s), an = P('foot_' + s), ball = P('ball_' + s);
    const handD = dir(wr, mid(P('index_01_' + s), P('pinky_01_' + s)));
    const palm = v3().crossVectors(dir(wr, P('index_01_' + s)), dir(wr, P('pinky_01_' + s))).normalize();
    return { up, lo, n, handD, palm, thigh: dir(hip, kn), calf: dir(kn, an), foot: dir(an, ball),
      L1: sh.distanceTo(el), L2: el.distanceTo(wr) };
  };
  const R = { l: side('l'), r: side('r') };
  const lateral = dir(P('thigh_r'), P('thigh_l'));
  // 손바닥 법선을 "몸 가운데를 보는 쪽"으로 맞춘다 (쉬는 자세에서 손바닥은 안쪽·아래)
  ['l', 'r'].forEach((s) => { const sg = s === 'l' ? 1 : -1; R[s].palmIn = R[s].palm.clone().multiplyScalar(R[s].palm.dot(lateral) * sg > 0 ? -1 : 1); });
  const shLat = dir(P('upperarm_r'), P('upperarm_l'));
  const spineUp = dir(P('pelvis'), P('neck_01'));
  const neckUp = dir(P('neck_01'), P('head'));
  return { B, rest, R, lateral, shLat, spineUp, neckUp, footY: Math.min(P('foot_l').y, P('foot_r').y), ballY: Math.min(P('ball_l').y, P('ball_r').y) };
}

// 뼈의 세계 회전을 정한다(부모의 현재 세계 회전을 빼서 지역 회전으로)
const setWorld = (rig, name, delta) => {
  const b = rig.B[name]; if (!b) return;
  const target = delta.clone().multiply(rig.rest[name].wq);
  const pq = b.parent.getWorldQuaternion(new THREE.Quaternion());
  b.quaternion.copy(pq.invert().multiply(target));
  b.updateMatrixWorld(true);
};

export function resetRig(rig) {
  Object.entries(rig.B).forEach(([n, b]) => b.quaternion.copy(rig.rest[n].q));
}

// J: PoseStage3D 의 joints() 결과(J). +z 가 심사위원 쪽, +x 가 선수의 왼쪽(정면일 때)
export function applyPose(rig, J, root, opts = {}) {
  resetRig(rig);
  root.position.set(0, 0, 0);
  root.updateMatrixWorld(true);
  const hipM = mid(J.lHip, J.rHip), shM = mid(J.lSh, J.rSh);
  const up = dir(hipM, shM);
  const hipLat = dir(J.rHip, J.lHip), shLat = dir(J.rSh, J.lSh);

  const qPel = frameDelta(v3().set(0, 1, 0), rig.lateral, up.clone().lerp(new THREE.Vector3(0, 1, 0), 0.35).normalize(), hipLat);
  const qChest = frameDelta(rig.spineUp, rig.shLat, up, shLat);
  setWorld(rig, 'pelvis', qPel);
  setWorld(rig, 'spine_01', qPel.clone().slerp(qChest, 0.35));
  setWorld(rig, 'spine_02', qPel.clone().slerp(qChest, 0.7));
  setWorld(rig, 'spine_03', qChest);
  ['clavicle_l', 'clavicle_r'].forEach(n => setWorld(rig, n, qChest));

  // 목·머리: 귀 가운데로 목, 코 방향으로 얼굴
  const earM = mid(J.lEar, J.rEar);
  const neckD = dir(shM, earM).lerp(up, 0.6).normalize();
  // 얼굴: 좌우로 돌린 방향은 그림대로, 위아래는 거의 수평(선수는 심사위원을 본다)
  // 머리는 가슴 정면에서 ±80° 안에서만 돈다. 뒤돌아선 그림은 코 방향이 거꾸로 읽히기도 해서 뒤집어 준다
  const cf = new THREE.Vector3(0, 0, 1).applyQuaternion(qChest); cf.y = 0; cf.normalize();
  const fh = J.nose.clone().sub(earM); fh.y = 0;
  let yaw = fh.lengthSq() < 1e-6 ? 0 : Math.atan2(cf.clone().cross(fh.normalize()).y, cf.dot(fh));
  if (Math.abs(yaw) > Math.PI * 0.55) yaw = yaw > 0 ? yaw - Math.PI : yaw + Math.PI;
  yaw = Math.max(-1.4, Math.min(1.4, yaw));
  const face = cf.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw); face.y = 0.04; face.normalize();
  const restFace = new THREE.Vector3(0, 0, 1);
  const qHead = frameDelta(rig.neckUp, restFace, neckD, face);
  setWorld(rig, 'neck_01', qChest.clone().slerp(qHead, 0.5));
  setWorld(rig, 'head', qHead);

  ['l', 'r'].forEach(s => {
    const R = rig.R[s];
    const Sh = J[s + 'Sh'], El = J[s + 'El'], Wr = J[s + 'Wr'];
    const u = dir(Sh, El), lo = dir(El, Wr);
    let n = v3().crossVectors(u, lo);
    // 팔이 거의 펴졌으면 굽힘 축이 없으니, 쉬는 자세의 축을 최소 회전으로 옮겨 쓴다
    const qMinU = new THREE.Quaternion().setFromUnitVectors(R.up, u);
    const nFallback = R.n.clone().applyQuaternion(qMinU);
    const bend = n.length();
    n = bend > 0.25 ? n.normalize() : n.normalize().multiplyScalar(bend / 0.25).add(nFallback.multiplyScalar(1 - bend / 0.25)).normalize();
    if (J.behind?.[s]) {
      // 머리 뒤로 깍지 낀 손: 모형의 뒤통수에 손목이 닿도록 팔 두 마디를 푼다(2관절 IK)
      const sg = s === 'l' ? 1 : -1;
      const hp = rig.B.head.getWorldPosition(v3());
      const upH = new THREE.Vector3(0, 1, 0).applyQuaternion(qHead), fwdH = new THREE.Vector3(0, 0, 1).applyQuaternion(qHead);
      const latH = rig.lateral.clone().applyQuaternion(qHead);
      const T = hp.clone().addScaledVector(upH, 0.075).addScaledVector(fwdH, -0.135).addScaledVector(latH, sg * 0.09);
      const S = rig.B['upperarm_' + s].getWorldPosition(v3());
      const pole = upH.clone().multiplyScalar(0.5).addScaledVector(latH, sg).addScaledVector(fwdH, 0.15);
      const d = T.clone().sub(S); const len = Math.min(Math.max(d.length(), Math.abs(R.L1 - R.L2) + 1e-3), (R.L1 + R.L2) * 0.999); d.normalize();
      const a = Math.acos(Math.min(1, Math.max(-1, (R.L1 * R.L1 + len * len - R.L2 * R.L2) / (2 * R.L1 * len))));
      const perp = pole.addScaledVector(d, -pole.dot(d)).normalize();
      const E = S.clone().addScaledVector(d, Math.cos(a) * R.L1).addScaledVector(perp, Math.sin(a) * R.L1);
      const W = S.clone().addScaledVector(d, len);
      const uu = dir(S, E), ll = dir(E, W), nn = v3().crossVectors(uu, ll).normalize();
      setWorld(rig, 'upperarm_' + s, frameDelta(R.up, R.n, uu, nn));
      setWorld(rig, 'lowerarm_' + s, frameDelta(R.lo, R.n, ll, nn));
      const hD = latH.clone().multiplyScalar(-sg).addScaledVector(upH, 0.35).normalize();
      setWorld(rig, 'hand_' + s, frameDelta(R.handD, R.palmIn, hD, fwdH));
    } else {
    const qU = frameDelta(R.up, R.n, u, n);
    setWorld(rig, 'upperarm_' + s, qU);
    setWorld(rig, 'lowerarm_' + s, frameDelta(R.lo, R.n, lo, n));
    // 손: 손목 → 검지·새끼 가운데, 손바닥 방향
    const hD = dir(Wr, mid(J[s + 'Idx'], J[s + 'Pinky']));
    const palm = v3().crossVectors(dir(Wr, J[s + 'Idx']), dir(Wr, J[s + 'Pinky']));
    const qLo = frameDelta(R.lo, R.n, lo, n);
    const palmT = palm.lengthSq() > 1e-6 ? palm.normalize() : R.palm.clone().applyQuaternion(qLo);
    setWorld(rig, 'hand_' + s, frameDelta(R.handD, R.palm, hD.lengthSq() > 0.5 ? hD : lo, palmT));
    }

    // 다리: 무릎은 발끝 쪽을 향한다
    const Hp = J[s + 'Hip'], Kn = J[s + 'Knee'], An = J[s + 'Ank'], Toe = J[s + 'Toe'], Heel = J[s + 'Heel'];
    const th = dir(Hp, Kn), ca = dir(Kn, An);
    const footD = dir(Heel, Toe);
    const kneeOff = Kn.clone().sub(mid(Hp, An));
    const fwdT = footD.clone().addScaledVector(th, -footD.dot(th)).normalize().add(kneeOff.clone().multiplyScalar(25)).normalize();
    const restFwd = new THREE.Vector3(0, 0, 1);
    setWorld(rig, 'thigh_' + s, frameDelta(R.thigh, restFwd, th, fwdT));
    setWorld(rig, 'calf_' + s, frameDelta(R.calf, restFwd, ca, fwdT));
    const fd = dir(An, Toe);
    setWorld(rig, 'foot_' + s, frameDelta(R.foot, R.calf.clone().negate(), fd, ca.clone().negate()));
  });

  // 주먹: 네 손가락은 마디마다 말고, 엄지는 감싼다 (fist 0~1)
  const fist = opts.fist ?? 1;
  const curl = (n, a) => { const b = rig.B[n]; if (!b) return; b.quaternion.copy(rig.rest[n].q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a)); };
  ['l', 'r'].forEach(s => {
    const fs = J.behind?.[s] ? 0.55 : fist; // 깍지 낀 손은 반쯤 굽힌다
    ['index', 'middle', 'ring', 'pinky'].forEach(f => ['01', '02', '03'].forEach(k => curl(`${f}_${k}_${s}`, 1.2 * fs)));
    ['02', '03'].forEach(k => curl(`thumb_${k}_${s}`, 0.7 * fs));
  });

  // 발이 바닥에 닿게
  root.updateMatrixWorld(true);
  const y = (n) => rig.B[n].getWorldPosition(v3()).y;
  const low = Math.min(y('foot_l') - rig.footY, y('foot_r') - rig.footY, y('ball_l') - rig.ballY, y('ball_r') - rig.ballY);
  root.position.y -= low;
  root.updateMatrixWorld(true);
}

// 숨쉬기: 포즈를 잡은 뒤의 자세를 기억해 두고, 가슴·어깨를 아주 살짝 들썩인다(머리는 제자리)
const BREATH = ['spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'head'];
export function captureBreath(rig) {
  const P = (n) => rig.B[n].getWorldPosition(v3());
  const lat = dir(P('upperarm_r'), P('upperarm_l'));
  const fwd = v3().crossVectors(lat, new THREE.Vector3(0, 1, 0)).normalize();
  rig.breath = { base: Object.fromEntries(BREATH.map((n) => [n, rig.B[n].quaternion.clone()])), lat, fwd };
}
export function breathe(rig, s) {
  const b = rig.breath; if (!b) return;
  const R = new THREE.Quaternion(); const pq = new THREE.Quaternion();
  const rot = (n, axis, ang) => {
    const bone = rig.B[n]; bone.parent.getWorldQuaternion(pq);
    R.setFromAxisAngle(axis, ang);
    bone.quaternion.copy(pq.clone().invert().multiply(R).multiply(pq).multiply(b.base[n]));
    bone.updateMatrixWorld(true);
  };
  rot('spine_02', b.lat, -0.006 * s);
  rot('spine_03', b.lat, -0.007 * s);
  rot('clavicle_l', b.fwd, 0.012 * s);
  rot('clavicle_r', b.fwd, -0.012 * s);
  rot('head', b.lat, 0.011 * s);
}
