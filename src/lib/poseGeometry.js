// 포징 스튜디오: 관절 좌표 → 각도·기울기 계산 (기준 그림과 카메라 모두 같은 식)
// 점 P[name] = { X, Y, v }: X·Y 는 같은 단위(가로 % 기준), v 는 신뢰도. left/right 는 선수 기준
import { KP, KP_NAMES } from '../data/poseKeypoints.js';

const MP_IDX = [0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16, 19, 20, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32];

// 기준 그림(2:3)의 관절. Y 를 가로 기준 단위로 (×1.5)
export const refPoints = (id) => {
  const k = KP[id];
  if (!k) return null;
  const P = {};
  KP_NAMES.forEach((n, i) => { const [x, y, v] = k[i]; P[n] = { X: x, Y: y * 1.5, v }; });
  return P;
};
// MediaPipe 33점 → 같은 이름. aspect = 영상 높이/너비
export const livePoints = (lm, aspect) => {
  const P = {};
  KP_NAMES.forEach((n, i) => { const q = lm[MP_IDX[i]]; P[n] = { X: q.x * 100, Y: q.y * 100 * aspect, v: q.visibility ?? 1 }; });
  return P;
};

export const angle = (a, b, c) => {
  const v1 = [a.X - b.X, a.Y - b.Y], v2 = [c.X - b.X, c.Y - b.Y];
  const d = Math.hypot(...v1) * Math.hypot(...v2);
  if (!d) return 0;
  return (Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / d))) * 180) / Math.PI;
};
const mid = (a, b) => ({ X: (a.X + b.X) / 2, Y: (a.Y + b.Y) / 2, v: Math.min(a.v, b.v) });
const tilt = (a, b) => (Math.atan((b.Y - a.Y) / ((b.X - a.X) || 1e-6)) * 180) / Math.PI; // 수평에서 기운 각

// 비교하는 관절 각도 8개
export const JOINTS = [
  { key: 'lEl', label: '왼 팔꿈치', group: 'arms', abc: ['lSh', 'lEl', 'lWr'], more: '팔꿈치를 더 굽히세요', less: '팔꿈치를 조금 펴세요' },
  { key: 'rEl', label: '오른 팔꿈치', group: 'arms', abc: ['rSh', 'rEl', 'rWr'], more: '팔꿈치를 더 굽히세요', less: '팔꿈치를 조금 펴세요' },
  { key: 'lSh', label: '왼 어깨 (팔 벌림)', group: 'arms', abc: ['lHip', 'lSh', 'lEl'], more: '팔을 조금 내리세요', less: '팔을 더 들어 올리세요' },
  { key: 'rSh', label: '오른 어깨 (팔 벌림)', group: 'arms', abc: ['rHip', 'rSh', 'rEl'], more: '팔을 조금 내리세요', less: '팔을 더 들어 올리세요' },
  { key: 'lHip', label: '왼 엉덩관절', group: 'pelvis', abc: ['lSh', 'lHip', 'lKnee'], more: '왼 다리를 몸 쪽으로 조금 더 당기세요', less: '몸을 더 세우세요' },
  { key: 'rHip', label: '오른 엉덩관절', group: 'pelvis', abc: ['rSh', 'rHip', 'rKnee'], more: '오른 다리를 몸 쪽으로 조금 더 당기세요', less: '몸을 더 세우세요' },
  { key: 'lKnee', label: '왼 무릎', group: 'legs', abc: ['lHip', 'lKnee', 'lAnk'], more: '왼 무릎을 살짝 굽히세요', less: '왼 무릎을 더 펴세요' },
  { key: 'rKnee', label: '오른 무릎', group: 'legs', abc: ['rHip', 'rKnee', 'rAnk'], more: '오른 무릎을 살짝 굽히세요', less: '오른 무릎을 더 펴세요' },
];
export const jointAngles = (P, minV = 0.5) => {
  const out = {};
  JOINTS.forEach(j => {
    const [a, b, c] = j.abc.map(n => P[n]);
    out[j.key] = Math.min(a.v, b.v, c.v) >= minV ? angle(a, b, c) : null;
  });
  return out;
};

// 선·비율 (그림 분석용)
export const bodyLines = (P, view) => {
  const sh = mid(P.lSh, P.rSh), hip = mid(P.lHip, P.rHip);
  const out = [];
  const st = tilt(P.rSh, P.lSh);
  out.push({ key: 'shoulder', group: 'torso', label: '어깨선 기울기', val: Math.abs(st), unit: '°', note: Math.abs(st) < 2 ? '수평' : `${st > 0 ? '오른' : '왼'}쪽 어깨가 높음` });
  const pt = tilt(P.rHip, P.lHip);
  out.push({ key: 'pelvis', group: 'pelvis', label: '골반선 기울기', val: Math.abs(pt), unit: '°', note: Math.abs(pt) < 2 ? '수평' : `${pt > 0 ? '오른' : '왼'}쪽 골반이 높음` });
  const lean = (Math.atan2(sh.X - hip.X, hip.Y - sh.Y) * 180) / Math.PI;
  out.push({ key: 'torso', group: 'torso', label: '몸통 기울기', val: Math.abs(lean), unit: '°', note: Math.abs(lean) < 3 ? '수직' : `화면 ${lean > 0 ? '오른' : '왼'}쪽으로 기움` });
  const hw = Math.hypot(P.lHip.X - P.rHip.X, P.lHip.Y - P.rHip.Y) || 1;
  const sw = Math.hypot(P.lSh.X - P.rSh.X, P.lSh.Y - P.rSh.Y);
  const aw = Math.hypot(P.lAnk.X - P.rAnk.X, P.lAnk.Y - P.rAnk.Y);
  out.push({ key: 'stance', group: 'feet', label: '스탠스 폭', val: aw / hw, unit: '×', note: '두 발목 사이 ÷ 골반 폭' });
  if (view !== 'side') out.push({ key: 'vtaper', group: 'torso', label: '어깨 ÷ 골반 폭', val: sw / hw, unit: '×', note: '화면에 보이는 V 테이퍼' });
  if (view === 'front') {
    ['l', 'r'].forEach(s => {
      const h = P[s + 'Heel'], t = P[s + 'Toe'];
      if (Math.min(h.v, t.v) < 0.5) return;
      const out_ = (Math.atan2(Math.abs(t.X - h.X), Math.max(0.1, t.Y - h.Y)) * 180) / Math.PI;
      out.push({ key: s + 'Foot', group: 'feet', label: `${s === 'l' ? '왼' : '오른'} 발끝 벌림`, val: out_, unit: '°', note: '정면에서 본 발 방향 (근사)' });
    });
    const et = tilt(P.rEye, P.lEye);
    out.push({ key: 'headTilt', group: 'head', label: '머리 기울기', val: Math.abs(et), unit: '°', note: Math.abs(et) < 3 ? '수평' : '한쪽으로 기움' });
    const em = mid(P.lEar, P.rEar), ew = Math.abs(P.lEar.X - P.rEar.X) || 1;
    const yaw = ((P.nose.X - em.X) / ew) * 90;
    out.push({ key: 'headTurn', group: 'head', label: '고개 돌림', val: Math.abs(yaw), unit: '°', note: Math.abs(yaw) < 12 ? '정면' : `화면 ${yaw > 0 ? '오른' : '왼'}쪽으로 돌림 (근사)` });
  }
  return out;
};

// 부위별 확대 영역 (기준 그림 기준) → [x%, y%(높이 기준), 너비%]
export const REGIONS = [
  { key: 'head', label: '머리·시선', groups: ['head'], pts: ['nose', 'lEye', 'rEye', 'lEar', 'rEar'], min: 26, pad: 2.6 },
  { key: 'arms', label: '팔·손', groups: ['arms', 'hands'], pts: ['rSh', 'rEl', 'rWr', 'rIdx'], min: 40, pad: 1.3 },
  { key: 'torso', label: '몸통', groups: ['torso'], pts: ['lSh', 'rSh', 'lHip', 'rHip'], min: 40, pad: 1.35 },
  { key: 'pelvis', label: '골반·복부', groups: ['pelvis'], pts: ['lHip', 'rHip'], extra: ['lKnee', 'rKnee', 'lSh', 'rSh'], min: 36, pad: 1.1 },
  { key: 'legs', label: '다리', groups: ['legs'], pts: ['lHip', 'rHip', 'lKnee', 'rKnee', 'lAnk', 'rAnk'], min: 40, pad: 1.15 },
  { key: 'feet', label: '발·스탠스', groups: ['feet'], pts: ['lAnk', 'rAnk', 'lHeel', 'rHeel', 'lToe', 'rToe'], min: 30, pad: 1.5 },
];
export const regionBox = (P, r) => {
  let pts = r.pts.map(n => P[n]);
  if (r.extra) { const [k1, k2, s1, s2] = r.extra.map(n => P[n]); pts = [...pts, mid(mid(P.lHip, P.rHip), mid(k1, k2)), mid(mid(P.lHip, P.rHip), mid(s1, s2))]; }
  const xs = pts.map(p => p.X), ys = pts.map(p => p.Y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  let w = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * r.pad + 8;
  w = Math.min(100, Math.max(r.min, w));
  const x = Math.min(Math.max(cx - w / 2, 0), 100 - w);
  const y = Math.min(Math.max(cy - w / 2, 0), 150 - w);
  return [x, y / 1.5, w];
};

// 카메라 자세 ↔ 기준 자세 비교. 옆·뒤 포즈는 좌우를 바꿔서도 비교해 더 잘 맞는 쪽
const SWAP = { lEl: 'rEl', rEl: 'lEl', lSh: 'rSh', rSh: 'lSh', lHip: 'rHip', rHip: 'lHip', lKnee: 'rKnee', rKnee: 'lKnee' };
export const compare = (ref, live, allowSwap) => {
  const run = (swap) => {
    const rows = JOINTS.map(j => {
      const r = ref[j.key], u = live[swap ? SWAP[j.key] : j.key];
      if (r == null || u == null) return null;
      return { ...j, ref: r, you: u, diff: u - r };
    }).filter(Boolean);
    const score = rows.length ? rows.reduce((t, x) => t + Math.max(0, 100 - Math.abs(x.diff) * 2.2), 0) / rows.length : 0;
    return { rows, score: Math.round(score), swap };
  };
  const a = run(false);
  if (!allowSwap) return a;
  const b = run(true);
  return b.score > a.score ? b : a;
};
export const feedbackOf = (rows) => {
  const w = [...rows].sort((p, q) => Math.abs(q.diff) - Math.abs(p.diff))[0];
  if (!w || Math.abs(w.diff) < 12) return null;
  return w.diff > 0 ? w.more : w.less;
};
