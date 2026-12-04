import React, { useEffect, useState } from 'react';
import MANIFEST from './data/avatarManifest.json';
import { AVATAR_SHOE_COLORS, AVATAR_SKIN_TONES, LEGACY_SKIN } from './avatarOptions.js';

// 실사 아바타: 제미나이로 만든 몸 그림 위에 옷·장식·머리 조각을 겹쳐 그린다 (public/avatar, .tools/avatar_build.py)
// · 체형은 몸무게·골격근·체지방으로 8가지 중 하나를 고른다
// · 옷·장식·머리 조각은 명암만 있는 회색 그림이라, 고른 색을 곱해서 칠한다 (CSS mask + multiply)
// · 그림을 못 불러오면 예전 그림 아바타(fallback)로 보여 준다

const [PW, PH] = MANIFEST.panel;
const loadImg = (src) => new Promise((resolve, reject) => { const im = new Image(); im.onload = () => resolve(im); im.onerror = reject; im.src = src; });
const IMG = '/avatar';

// ── 체형 고르기 ───────────────────────────────────────────
// 골격근 비율(골격근 ÷ 몸무게)과 체지방률로 나눈다. 기록이 없으면 '보통'
export const pickBodyType = (gender, stats) => {
  const w = parseFloat(stats?.weight), m = parseFloat(stats?.muscle), f = parseFloat(stats?.fat);
  const female = gender === 'female';
  if (!(w > 0)) return 'average';
  const mr = m > 0 ? m / w : null;
  if (female) {
    if (f >= 38) return mr && mr >= 0.4 ? 'powerlifter' : 'obese';
    if (f >= 31) return mr && mr >= 0.41 ? 'powerlifter' : 'chubby';
    if (mr !== null) {
      if (mr >= 0.46 && f <= 18) return 'bodybuilder';
      if (mr >= 0.43) return 'muscular';
      if (mr >= 0.4 && (!(f > 0) || f <= 24)) return 'fit';
    }
    return w < 48 ? 'skinny' : 'average';
  }
  if (f >= 30) return mr && mr >= 0.43 ? 'powerlifter' : 'obese';
  if (f >= 22) return mr && mr >= 0.45 ? 'powerlifter' : 'chubby';
  if (mr !== null) {
    if (mr >= 0.5 && (!(f > 0) || f <= 12)) return 'bodybuilder';
    if (mr >= 0.47) return 'muscular';
    if (mr >= 0.44 && (!(f > 0) || f <= 16)) return 'fit';
  }
  return w < 62 ? 'skinny' : 'average';
};

// 피부색: 그림의 피부(밝은 중간 톤)를 기준으로 밝기·채도를 바꿔 맞춘다
const SKIN_FILTERS = [
  'brightness(1.07) saturate(0.82)', 'none', 'brightness(0.95) saturate(1.06) sepia(0.06)',
  'brightness(0.84) saturate(1.1) sepia(0.12)', 'brightness(0.68) saturate(1.14) sepia(0.18)', 'brightness(0.5) saturate(1.2) sepia(0.22)',
];

// 예전 값·성별에 없는 옷은 비슷한 것으로 바꿔 보여 준다
// (여자 바탕 그림은 스포츠 브라를 입고 있어서 '상의 없음'이면 그대로)
const SHARED_TOPS = ['tshirt', 'tank', 'compression', 'zipup', 'oversized', 'sweatshirt', 'windbreaker', 'padvest', 'singlet'];
const TOP_FOR = {
  male: { ...Object.fromEntries(SHARED_TOPS.map(t => [t, t])), hoodie: 'hoodie', stringer: 'stringer', sleevehoodie: 'sleevehoodie', croptank: 'tank', croplong: 'compression', none: null },
  female: { ...Object.fromEntries(SHARED_TOPS.map(t => [t, t])), hoodie: 'crophoodie', stringer: 'tank', sleevehoodie: 'crophoodie', croptank: 'croptank', croplong: 'croplong', none: null },
};
const SHOE = { runner: 'shoes', hightops: 'hightops', liftshoes: 'liftshoes', slides: 'slides', court: 'court', socks: 'socks', none: null };
const NECK = { chain: 'chain', towel: 'towel', headphones: 'headphones', dogtag: 'dogtag', medal: 'medal', whistle: 'whistle' };
const BODY_ACC = { belt: 'belt', vest: 'vest', bag: 'bag', kneesleeve: 'kneesleeve', wraps: 'wraps', gloves: 'gloves', armband: 'armband', elbowsleeve: 'elbowsleeve', backpack: 'backpack' };

// 이 성별에서 이 항목의 그림이 있는지 (꾸미기 칸에 보일지). '없음'은 늘 있다
const WEAR_FIELD = { topStyle: (g, v) => TOP_FOR[g][v], bottomStyle: (g, v) => v, shoeStyle: (g, v) => SHOE[v], neckAcc: (g, v) => NECK[v], bodyAcc: (g, v) => BODY_ACC[v] };
const HEAD_FIELD = { hairStyle: 'hair', facialHair: 'beard', hat: 'hat', faceAcc: 'face' };
export const avatarHas = (gender, field, value) => {
  if (value === 'none' && field !== 'topStyle') return true;
  const g = gender === 'female' ? 'f' : 'm';
  if (WEAR_FIELD[field]) {
    const item = WEAR_FIELD[field](gender === 'female' ? 'female' : 'male', value);
    if (item === null) return true;
    return !!item && (MANIFEST.wear[`${g}-average`] || []).includes(item);
  }
  if (HEAD_FIELD[field]) return !!MANIFEST.head[`${g}-${HEAD_FIELD[field]}-${value}`];
  if (field === 'faceExpression') return value === 'normal' || !!MANIFEST.face?.[`${g}-${value}`];
  if (field === 'tattoo') return !!MANIFEST.tattoo?.[value];
  if (field === 'aura') return value === 'sweat' || !!MANIFEST.aura?.[value];
  return true;
};

// 타투 자리: [가운데 x, 가운데 y, 너비, 회전] (몸 그림 px)
const tattooPlace = (name, b) => {
  const h = b.head, c = b.chest, a = b.arm;
  if (name === 'scar') return [h.cx + h.w * 0.2, h.top + h.w * 0.8, h.w * 0.18, 0];
  if (name === 'cross') return [h.cx - h.w * 0.19, h.top + h.w * 0.7, h.w * 0.1, 0];
  if (name === 'chest_tribal' && c) return [c.cx, c.cy, c.w, 0];
  if (name === 'arm_tribal' && a) return [a.cx, a.cy, a.w * 1.2, 22];
  return null;
};

// ── 체형 조절 ─────────────────────────────────────────────
// 몸 그림마다 찾아 둔 부위 자리(bodies[*].tune, .tools/gpt/tune_anchors.py)를 중심으로
// 몸·옷 그림을 똑같이 부드럽게 늘리거나 줄인다 (옷이 몸에 맞은 채로 같이 바뀐다)
// 값은 -1(작게) ~ 1(크게). 머리 쪽 조각은 그대로 둔다
export const BODY_TUNE = {
  female: [['chest', '가슴'], ['waist', '허리'], ['hip', '골반'], ['glute', '엉덩이'], ['thigh', '허벅지'], ['arm', '팔']],
  male: [['shoulder', '어깨'], ['chest', '가슴'], ['arm', '팔'], ['lat', '등 (광배)'], ['waist', '허리'], ['thigh', '허벅지'], ['calf', '종아리']],
};
const warpOps = (t, tune) => {
  const o = [], cx = t.cx, w = t.w;
  const amp = (k, up, down) => { const v = Math.max(-1, Math.min(1, +tune[k] || 0)); return v > 0 ? up * v : down * v; };
  // 부풀리기(양쪽 대칭) · 가로 띠 늘리기
  const bulge = (x, y, R, a) => { if (a) o.push([0, x, y, R, a], [0, 2 * cx - x, y, R, a]); };
  const band = (y, sy, half, a) => { if (a) o.push([1, y, sy, half, a]); };
  bulge(cx + t.pec.dx, t.pec.y, t.pec.r * 1.3, amp('chest', 0.6, 0.35));
  bulge(t.shoulder.x, t.shoulder.y, t.shoulder.r * 1.25, amp('shoulder', 0.6, 0.3));
  bulge(t.arm.x, t.arm.y, t.arm.r * 1.2, amp('arm', 0.65, 0.3));
  bulge(t.glute.x, t.glute.y, t.glute.r * 1.3, amp('glute', 0.3, 0.15));
  bulge(t.thigh.x, t.thigh.y, t.thigh.r * 1.5, amp('thigh', 0.45, 0.25));
  bulge(t.calf.x, t.calf.y, t.calf.r * 1.6, amp('calf', 0.6, 0.3));
  band(t.lat.y, w * 0.7, t.lat.half, amp('lat', 0.18, 0.1));
  band(t.waist.y, w * 0.5, t.waist.half, amp('waist', 0.16, 0.16));
  band(t.hip.y, (t.crotch - t.waist.y) * 0.6, t.hip.half, amp('hip', 0.11, 0.06));
  return o;
};
// 결과 그림의 (x, y) 에 원래 그림의 어디를 가져올지
const warpPoint = (w, x, y) => {
  const { cx, w: hw } = w.t;
  for (const op of w.ops) {
    if (op[0] === 0) {
      const [, x0, y0, R, a] = op;
      const f = 1 + a * Math.exp(-((x - x0) ** 2 + (y - y0) ** 2) / (R * R));
      x = x0 + (x - x0) / f; y = y0 + (y - y0) / f;
    } else {
      const [, y0, sy, half, a] = op;
      const h0 = half * 1.1, h1 = h0 + 0.6 * hw;
      let hx = Math.min(1, Math.max(0, (h1 - Math.abs(x - cx)) / (h1 - h0))); hx = hx * hx * (3 - 2 * hx);
      x = cx + (x - cx) / (1 + a * Math.exp(-(((y - y0) / sy) ** 2)) * hx);
    }
  }
  return [x, y];
};
const warpMaps = new Map();
const warpMap = (w) => {
  let m = warpMaps.get(w.key);
  if (m) return m;
  const sx = new Float32Array(PW * PH), sy = new Float32Array(PW * PH);
  for (let y = 0, i = 0; y < PH; y++) for (let x = 0; x < PW; x++, i++) { const p = warpPoint(w, x, y); sx[i] = p[0]; sy[i] = p[1]; }
  m = { sx, sy };
  warpMaps.set(w.key, m);
  if (warpMaps.size > 6) warpMaps.delete(warpMaps.keys().next().value);
  return m;
};
const warpToUrl = (im, w) => new Promise((resolve) => {
  const c = document.createElement('canvas'); c.width = PW; c.height = PH;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0, PW, PH);
  const src = g.getImageData(0, 0, PW, PH).data;
  const out = g.createImageData(PW, PH), d = out.data;
  const { sx, sy } = warpMap(w);
  for (let i = 0; i < PW * PH; i++) {
    const fxs = sx[i], fys = sy[i];
    if (fxs < 0 || fys < 0 || fxs > PW - 1 || fys > PH - 1) continue;
    const x0 = fxs | 0, y0 = fys | 0, fx = fxs - x0, fy = fys - y0;
    const x1 = Math.min(PW - 1, x0 + 1), y1 = Math.min(PH - 1, y0 + 1);
    const p00 = (y0 * PW + x0) * 4, p10 = (y0 * PW + x1) * 4, p01 = (y1 * PW + x0) * 4, p11 = (y1 * PW + x1) * 4;
    // 가장자리 색이 어두워지지 않게 투명도를 곱해서 섞는다
    const w00 = (1 - fx) * (1 - fy) * src[p00 + 3], w10 = fx * (1 - fy) * src[p10 + 3], w01 = (1 - fx) * fy * src[p01 + 3], w11 = fx * fy * src[p11 + 3];
    const a = w00 + w10 + w01 + w11;
    if (a <= 0) continue;
    const o = i * 4;
    d[o] = (src[p00] * w00 + src[p10] * w10 + src[p01] * w01 + src[p11] * w11) / a;
    d[o + 1] = (src[p00 + 1] * w00 + src[p10 + 1] * w10 + src[p01 + 1] * w01 + src[p11 + 1] * w11) / a;
    d[o + 2] = (src[p00 + 2] * w00 + src[p10 + 2] * w10 + src[p01 + 2] * w01 + src[p11 + 2] * w11) / a;
    d[o + 3] = a;
  }
  g.putImageData(out, 0, 0);
  c.toBlob(b => resolve(b ? URL.createObjectURL(b) : null), 'image/webp', 0.92);
});
// 늘린 그림 (src|모양) → blob 주소. 오래 안 쓴 것부터 버린다
const warpReady = new Map(), warpPending = new Map();
const warpGet = (src, w) => {
  const k = `${src}|${w.key}`, u = warpReady.get(k);
  if (u) { warpReady.delete(k); warpReady.set(k, u); }
  return u;
};
export const warpSrc = (src, w) => {
  if (!w) return Promise.resolve(src);
  const k = `${src}|${w.key}`;
  if (warpReady.has(k)) return Promise.resolve(warpGet(src, w));
  if (!warpPending.has(k)) {
    warpPending.set(k, loadImg(src).then(im => warpToUrl(im, w)).catch(() => null).then(u => {
      warpPending.delete(k);
      warpReady.set(k, u || src);
      while (warpReady.size > 160) {
        const [ok, ou] = warpReady.entries().next().value;
        warpReady.delete(ok);
        if (ou && ou.startsWith('blob:')) URL.revokeObjectURL(ou);
      }
      return u || src;
    }));
  }
  return warpPending.get(k);
};
// 타투처럼 자리를 정해 붙이는 조각은 그 가운데가 옮겨 가는 만큼만 같이 옮긴다
const warpBox = (box, w) => {
  if (!w || !box) return box;
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2, [sx, sy] = warpPoint(w, cx, cy);
  return { ...box, x: box.x + (cx - sx), y: box.y + (cy - sy) };
};

// 회색 명암 그림 위에 고른 색을 곱한다
const Tinted = ({ src, color, style }) => (
  <div style={{ position: 'absolute', isolation: 'isolate', ...style }}>
    <img src={src} alt="" draggable={false} style={{ width: '100%', height: '100%', display: 'block' }} />
    {color && (
      <div style={{
        position: 'absolute', inset: 0, background: color, mixBlendMode: 'multiply',
        WebkitMaskImage: `url(${src})`, maskImage: `url(${src})`, WebkitMaskSize: '100% 100%', maskSize: '100% 100%',
      }} />
    )}
  </div>
);

const FULL = { left: 0, top: 0, width: '100%', height: '100%' };
const pct = (v, total) => `${(v / total) * 100}%`;

// 실사 오라 (public/avatar/aura): 4장짜리 움직임을 번갈아 보여 준다. 한 바퀴 도는 시간(초)
const AURA_LOOP = { glow: 2.4, fire: 0.8, lightning: 0.6, frost: 3, dark: 2.6 };
// 오라는 평균 체형 실루엣 기준이라, 체형 너비에 맞춰 옆으로 조금 줄인다 (그대로와 몸 너비의 중간)
const auraScaleX = (spec) => (1 + (MANIFEST.bodies[spec.key]?.span || MANIFEST.auraSpan) / MANIFEST.auraSpan) / 2;
const hasAuraArt = (aura) => !!MANIFEST.aura?.[aura];

// 그림이 없는 오라는 아바타 둘레 빛으로 보여 준다
const AURA_CSS = `
@keyframes gsAuraFrame { 0% { opacity: 0 } 10% { opacity: 1 } 25% { opacity: 1 } 35% { opacity: 0 } 100% { opacity: 0 } }
@keyframes gsAuraPulse { 0%,100% { opacity: .55 } 50% { opacity: 1 } }
@keyframes gsAuraFlicker { 0%,100% { opacity: .7 } 20% { opacity: 1 } 40% { opacity: .5 } 60% { opacity: .95 } 80% { opacity: .6 } }
@keyframes gsAuraBolt { 0%,100% { opacity: .35 } 8% { opacity: 1 } 12% { opacity: .3 } 16% { opacity: .9 } 30% { opacity: .4 } }
`;
let auraCssAdded = false;
const ensureAuraCss = () => {
  if (auraCssAdded || typeof document === 'undefined') return;
  auraCssAdded = true;
  const el = document.createElement('style'); el.textContent = AURA_CSS; document.head.appendChild(el);
};

// 이 프로필이면 어떤 그림을 어디에 겹치는지 (화면 아바타와 오운완 카드 그림이 같이 쓴다)
// layers: [{ id, src, color, box }] — box 가 없으면 몸 그림 전체 크기, 있으면 몸 그림 기준 px 위치
export const avatarSpec = (profile, bodyStats) => {
  const gender = profile?.gender === 'female' ? 'female' : 'male';
  const g = gender === 'female' ? 'f' : 'm';
  const key = `${g}-${pickBodyType(gender, bodyStats)}`;
  const body = MANIFEST.bodies[key];
  if (!body) return null;
  const gm = !!profile?.gm && !!MANIFEST.gm[key];
  const skin = LEGACY_SKIN[profile?.skinColor] || profile?.skinColor || AVATAR_SKIN_TONES[1];
  const skinFilter = gm ? 'none' : (SKIN_FILTERS[Math.max(0, AVATAR_SKIN_TONES.indexOf(skin))] || 'none');
  const have = new Set(MANIFEST.wear[key] || []);
  // 수영복·대회복은 바탕 옷 대신 입은 몸 그림으로 바꾸고, 그 위에 색을 곱한다
  const bottom = profile?.bottomStyle || 'shorts';
  const swim = !gm && !!MANIFEST.swim?.[`${key}-${bottom}`];
  const layers = [];
  if (!gm) {
    const hg = body.head;
    // 표정: 표정 그림의 얼굴 가운데를 머리 크기에 맞춰 덮는다 (피부색도 몸과 같게)
    const fk = `${g}-${profile?.faceExpression || 'normal'}`, fr = MANIFEST.face?.[fk];
    if (fr) layers.push({ id: 'face', src: `${IMG}/face/${fk}.webp`, plain: true, filter: skinFilter,
      box: { x: hg.cx + fr[0] * hg.w, y: hg.top + fr[1] * hg.w, w: fr[2] * hg.w, h: fr[3] * hg.w } });
    // 타투·흉터: 옷 아래, 피부 위에 고른 색 잉크로
    const tn = profile?.tattoo || 'none', ratio = MANIFEST.tattoo?.[tn], place = ratio && tattooPlace(tn, body);
    if (place) {
      const [tx, ty, tw, rot] = place, th = tw / ratio;
      layers.push({ id: 'tattoo', src: `${IMG}/tattoo/${tn}.webp`, ink: true, color: profile?.tattooColor || '#171717', rot,
        box: { x: tx - tw / 2, y: ty - th / 2, w: tw, h: th } });
    }
  }
  const wear = (item, color) => { if (item && have.has(item)) layers.push({ id: item, src: `${IMG}/wear/${key}-${item}.webp`, color }); };

  if (!gm) {
    const legacyAcc = profile?.accessory || 'none';
    const top = TOP_FOR[gender][profile?.topStyle || 'tshirt'] ?? null;
    const neck = NECK[profile?.neckAcc] || null;
    const bodyAcc = BODY_ACC[profile?.bodyAcc !== undefined ? profile.bodyAcc : (legacyAcc === 'belt' ? 'belt' : 'none')] || null;
    // 아래에서 위로: 신발 → 하의 → 무릎 보호대 → 상의 → 벨트·조끼·가방 → 목 장식
    if (profile?.shoeStyle !== 'none') wear(SHOE[profile?.shoeStyle] || 'shoes', profile?.shoeColor || AVATAR_SHOE_COLORS[0]);
    wear(bottom, profile?.bottomColor || '#171717');
    if (bodyAcc === 'kneesleeve') wear('kneesleeve', profile?.bodyAccColor || '#171717');
    wear(top, profile?.shirtColor || '#10b981');
    if (bodyAcc && bodyAcc !== 'kneesleeve') wear(bodyAcc, profile?.bodyAccColor || '#171717');
    wear(neck, profile?.neckAccColor || '#fbbf24');

    // 머리 장식은 몸 그림의 머리 크기·위치에 맞춰 놓는다
    const hg = body.head;
    const head = (slot, name, color) => {
      const hk = `${g}-${slot}-${name}`, r = MANIFEST.head[hk];
      if (!r) return;
      const [rx, ry, rw, rh] = r;
      layers.push({ id: hk, src: `${IMG}/head/${hk}.webp`, color, box: { x: hg.cx + rx * hg.w, y: hg.top + ry * hg.w, w: rw * hg.w, h: rh * hg.w } });
    };
    const hairColor = profile?.hairColor || '#171717';
    const hat = profile?.hat !== undefined ? profile.hat : (legacyAcc === 'headband' || legacyAcc === 'cap' ? legacyAcc : 'none');
    const faceAcc = profile?.faceAcc !== undefined ? profile.faceAcc : (legacyAcc === 'glasses' ? 'glasses' : 'none');
    // 고른 머리 그림이 없으면(아직 안 그린 것) 민머리 대신 비슷한 짧은 머리로
    const hairName = profile?.hairStyle || 'classic';
    head('hair', hairName === 'none' || MANIFEST.head[`${g}-hair-${hairName}`] ? hairName : ['classic', 'short', 'crew'].find(n => MANIFEST.head[`${g}-hair-${n}`]), hairColor);
    if (gender === 'male') head('beard', profile?.facialHair || 'none', hairColor);
    head('face', faceAcc, profile?.faceAccColor || '#171717');
    head('hat', hat, profile?.hatColor || '#ef4444');
  }
  // 체형 조절: 이 성별에서 고를 수 있는 부위만, 0.05 단위로
  const tv = profile?.bodyTune || {};
  const parts = body.tune ? BODY_TUNE[gender].map(([k]) => [k, Math.round((+tv[k] || 0) * 20) / 20]).filter(([, v]) => v) : [];
  const warp = parts.length ? { key: `${key}|${parts.map(p => p.join(':')).join(',')}`, t: body.tune, ops: warpOps(body.tune, Object.fromEntries(parts)) } : null;
  if (warp) layers.forEach(L => { if (L.ink) L.box = warpBox(L.box, warp); });
  return {
    key, head: body.head, gm, skinFilter, layers, warp,
    bodySrc: gm ? `${IMG}/gm/${key}.webp` : swim ? `${IMG}/body/${key}-${bottom}.webp` : `${IMG}/body/${key}.webp`,
    aura: profile?.aura || 'none', auraColor: profile?.auraColor || '#eab308',
  };
};

// 캔버스에 실사 아바타를 그린다 (오운완 카드 저장용). x·y 는 왼쪽 위, h 는 그릴 높이
export const drawPhotoAvatar = async (ctx, spec, x, y, h) => {
  const k = h / PH;
  const body = await loadImg(await warpSrc(spec.bodySrc, spec.warp));
  const art = hasAuraArt(spec.aura);
  if (art) {
    // 오라 첫 장면: 고른 색으로 칠한 빛 + 밝은 심지
    try {
      const [strip, core] = await Promise.all([loadImg(`${IMG}/aura/${spec.aura}.webp`), loadImg(`${IMG}/aura/${spec.aura}-core.webp`)]);
      const sx = auraScaleX(spec), w = Math.round(PW * k * sx), hh = Math.round(h);
      const c = document.createElement('canvas'); c.width = w; c.height = hh;
      const cx = c.getContext('2d');
      cx.fillStyle = spec.auraColor; cx.fillRect(0, 0, w, hh);
      cx.globalCompositeOperation = 'destination-in'; cx.drawImage(strip, 0, 0, PW, PH, 0, 0, w, hh);
      cx.globalCompositeOperation = 'source-over'; cx.drawImage(core, 0, 0, PW, PH, 0, 0, w, hh);
      ctx.drawImage(c, x + (PW * k - w) / 2, y);
    } catch (e) {}
  }
  ctx.save();
  if (!art && spec.aura !== 'none' && spec.aura !== 'sweat') { ctx.shadowColor = spec.auraColor; ctx.shadowBlur = 60; }
  else { ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 24; }
  if (spec.skinFilter !== 'none' && 'filter' in ctx) ctx.filter = spec.skinFilter;
  ctx.drawImage(body, x, y, PW * k, h);
  ctx.restore();
  for (const L of spec.layers) {
    let im;
    try { im = await loadImg(L.box ? L.src : await warpSrc(L.src, spec.warp)); } catch (e) { continue; }
    const b = L.box || { x: 0, y: 0, w: PW, h: PH };
    const w = Math.max(1, Math.round(b.w * k)), hh = Math.max(1, Math.round(b.h * k));
    if (L.plain) {
      ctx.save();
      if (L.filter && L.filter !== 'none' && 'filter' in ctx) ctx.filter = L.filter;
      ctx.drawImage(im, x + b.x * k, y + b.y * k, w, hh);
      ctx.restore();
      continue;
    }
    if (L.ink) {
      const c2 = document.createElement('canvas'); c2.width = w; c2.height = hh;
      const t = c2.getContext('2d');
      t.fillStyle = L.color; t.fillRect(0, 0, w, hh);
      t.globalCompositeOperation = 'destination-in'; t.drawImage(im, 0, 0, w, hh);
      ctx.save();
      ctx.globalAlpha = 0.85; ctx.globalCompositeOperation = 'multiply';
      ctx.translate(x + (b.x + b.w / 2) * k, y + (b.y + b.h / 2) * k);
      if (L.rot) ctx.rotate((L.rot * Math.PI) / 180);
      ctx.drawImage(c2, -w / 2, -hh / 2);
      ctx.restore();
      continue;
    }
    // 회색 명암 × 고른 색, 모양은 원래 그림 그대로
    const c = document.createElement('canvas'); c.width = w; c.height = hh;
    const cx = c.getContext('2d');
    cx.drawImage(im, 0, 0, w, hh);
    if (L.color) {
      cx.globalCompositeOperation = 'multiply'; cx.fillStyle = L.color; cx.fillRect(0, 0, w, hh);
      cx.globalCompositeOperation = 'destination-in'; cx.drawImage(im, 0, 0, w, hh);
    }
    ctx.drawImage(c, x + b.x * k, y + b.y * k);
  }
};

export const PhotoAvatar = ({ profile, bodyStats, size = 'w-32 h-64', crop = false, fallback: Fallback, ...rest }) => {
  const [failed, setFailed] = useState(false);
  const [, bump] = useState(0);
  const spec = avatarSpec(profile, bodyStats);
  // 체형 조절: 늘린 그림이 준비되면 바꿔 끼운다 (몸이 아직이면 전부 원래 그림, 몸이 됐으면 아직인 조각만 잠깐 숨김)
  const warp = spec?.warp;
  const need = warp ? [spec.bodySrc, ...spec.layers.filter(L => !L.box).map(L => L.src)] : [];
  const missing = warp ? need.filter(s => !warpGet(s, warp)) : [];
  useEffect(() => {
    if (!missing.length) return undefined;
    let live = true;
    Promise.all(missing.map(s => warpSrc(s, warp))).then(() => { if (live) bump(n => n + 1); });
    return () => { live = false; };
  }, [missing.join('|'), warp?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const bodyReady = !warp || !!warpGet(spec.bodySrc, warp);
  const W = (src) => (warp && bodyReady && warpGet(src, warp)) || src;
  const hidden = (src) => warp && bodyReady && !warpGet(src, warp);
  if (failed || !spec) return Fallback ? <Fallback profile={profile} bodyStats={bodyStats} size={size} crop={crop} {...rest} /> : null;
  const { skinFilter, aura, auraColor } = spec;
  const layers = spec.layers.map(L => {
    const box = L.box ? { left: pct(L.box.x, PW), top: pct(L.box.y, PH), width: pct(L.box.w, PW), height: pct(L.box.h, PH) } : FULL;
    if (L.plain) return <img key={L.id} src={L.src} alt="" draggable={false} style={{ position: 'absolute', ...box, filter: L.filter }} />;
    if (L.ink) return (
      <div key={L.id} style={{
        position: 'absolute', ...box, transform: L.rot ? `rotate(${L.rot}deg)` : undefined, background: L.color, opacity: 0.85, mixBlendMode: 'multiply',
        WebkitMaskImage: `url(${L.src})`, maskImage: `url(${L.src})`, WebkitMaskSize: '100% 100%', maskSize: '100% 100%',
      }} />
    );
    if (L.box) return <Tinted key={L.id} src={L.src} color={L.color} style={box} />;
    return <Tinted key={L.id} src={W(L.src)} color={L.color} style={{ ...box, visibility: hidden(L.src) ? 'hidden' : undefined }} />;
  });

  // crop: true·'head' 얼굴, 'top' 상체, 'bottom' 하체, 'feet' 발, 'full' 전신 (꾸미기 칸 미리보기용, 오라도 보임)
  const showAura = (!crop || crop === 'full') && aura !== 'none' && aura !== 'sweat';
  if (showAura) ensureAuraCss();
  const auraArt = showAura && hasAuraArt(aura);
  const auraAnim = aura === 'fire' ? 'gsAuraFlicker 0.9s infinite' : aura === 'lightning' ? 'gsAuraBolt 1.6s infinite' : 'gsAuraPulse 2.8s ease-in-out infinite';
  const auraBlur = aura === 'fire' ? 10 : aura === 'lightning' ? 6 : 12;

  const bodySrc = W(spec.bodySrc);
  const figure = (
    <div style={{ position: 'relative', height: '100%', aspectRatio: `${PW} / ${PH}`, margin: '0 auto' }}>
      {auraArt && (
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, transform: `scaleX(${auraScaleX(spec)})`, pointerEvents: 'none' }}>
          {[0, 1, 2, 3].map(i => {
            const T = AURA_LOOP[aura] || 2;
            const pos = `${(i * 100) / 3}% 0`;
            return (
              <div key={i} style={{ position: 'absolute', inset: 0, opacity: 0, animation: `gsAuraFrame ${T}s linear ${(-i * T) / 4}s infinite` }}>
                <div style={{
                  position: 'absolute', inset: 0, background: auraColor,
                  WebkitMaskImage: `url(${IMG}/aura/${aura}.webp)`, maskImage: `url(${IMG}/aura/${aura}.webp)`,
                  WebkitMaskSize: '400% 100%', maskSize: '400% 100%', WebkitMaskPosition: pos, maskPosition: pos,
                }} />
                <div style={{ position: 'absolute', inset: 0, backgroundImage: `url(${IMG}/aura/${aura}-core.webp)`, backgroundSize: '400% 100%', backgroundPosition: pos }} />
              </div>
            );
          })}
        </div>
      )}
      {showAura && !auraArt && (
        <img src={bodySrc} alt="" aria-hidden="true" draggable={false} style={{
          position: 'absolute', inset: 0, width: '100%', height: '100%', animation: auraAnim,
          filter: `brightness(0) drop-shadow(0 0 ${auraBlur * 0.4}px ${auraColor}) drop-shadow(0 0 ${auraBlur}px ${auraColor}) drop-shadow(0 0 ${auraBlur * 1.8}px ${auraColor})`,
        }} />
      )}
      <img src={bodySrc} alt="" draggable={false} onError={() => { if (bodySrc === spec.bodySrc) setFailed(true); }} style={{
        position: 'absolute', inset: 0, width: '100%', height: '100%', filter: skinFilter,
      }} />
      {layers}
      {aura === 'sweat' && (!crop || crop === 'full') && (
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 30%, rgba(255,255,255,0.18), transparent 60%)', mixBlendMode: 'screen', pointerEvents: 'none' }} />
      )}
    </div>
  );

  if (crop) {
    // 얼굴만: 머리를 가운데 두고 확대. 다른 부분은 정사각형으로 그 자리를 가운데 둔다
    const hg = spec.head;
    const REGION = { top: [0.36, 0.4], bottom: [0.66, 0.4], feet: [0.91, 0.22], full: [0.5, 1] };
    const r = REGION[crop];
    const S = r ? PH * r[1] : hg.w * 2.2;
    const x0 = r ? PW / 2 - S / 2 : hg.cx - S / 2, y0 = r ? PH * r[0] - S / 2 : hg.top - hg.w * 0.3;
    return (
      <div className={`${size} relative overflow-hidden`} role="img" aria-label="내 아바타">
        <div style={{ position: 'absolute', width: `${(PW / S) * 100}%`, height: `${(PH / S) * 100}%`, left: `${(-x0 / S) * 100}%`, top: `${(-y0 / S) * 100}%` }}>
          {figure}
        </div>
      </div>
    );
  }
  return (
    <div className={`${size} flex justify-center items-end relative`} role="img" aria-label="내 아바타">
      {figure}
    </div>
  );
};
