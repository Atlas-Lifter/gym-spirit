import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAppInApp } from './lib/appInApp.js';
import { X, ChevronLeft, ChevronRight, Trophy, Lightbulb, AlertTriangle, Camera, Play, Pause, RotateCcw, Eye, Ruler, Volume2, VolumeX, Timer, Layers, ScanLine, Sparkles } from 'lucide-react';
import { PosingFigure, GROUPS } from './posingFigure.jsx';
import { POSES, DIVISIONS } from './posingData.js';
import { Posing3D } from './Posing3D.jsx';
const PoseStage3D = React.lazy(() => import('./PoseStage3D.jsx'));
import { STEP_READY } from './data/stepReady.js';
import { MISTAKES, misImg } from './data/posingMistakes.js';
import { refPoints, jointAngles, bodyLines, JOINTS, REGIONS, regionBox, livePoints, compare, feedbackOf } from './lib/poseGeometry.js';
import { BONES, loadPose, nextTs } from './lib/pose.js';

// 포징 스튜디오 (앱 속 앱): 종목·포즈 · 포즈 정밀 분석(각도·부위·단계·실수·3D) · 카메라 포즈 거울 · 무대 루틴 · 기록

const canWebGL = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
const posePhoto = (id, small) => `/posing/${id}${small ? '-s' : ''}.webp`;
const stepPhoto = (id, i, small) => `/posing/step-${id}-${i}${small ? '-s' : ''}.webp`;
const VIEW_LABEL = { front: '정면', back: '후면', side: '측면' };
const GROUP_LABEL = { feet: '발', legs: '다리', pelvis: '골반', torso: '몸통', arms: '팔', hands: '손', head: '머리' };
const GOLD = '#f5b70a';
const groupsUntil = (pose, i) => {
  if (i >= pose.steps.length - 1) return GROUPS;
  const set = new Set();
  pose.steps.slice(0, i + 1).forEach(s => s.g.forEach(g => set.add(g)));
  return [...set];
};

// 시선·표정·무대 매너
const GAZE = {
  front: ['시선은 심사위원석 가운데, 턱은 바닥과 수평', '눈을 크게 뜨고 자연스러운 미소 (윗니가 살짝 보이게)', '수축이 강해도 얼굴은 편하게: 인상을 쓰면 컨디션이 나빠 보여요', '포즈를 바꿀 때도 시선은 그대로, 고개만 따라 돌리지 않기'],
  side: ['고개는 몸통과 같은 방향(옆)을 보고, 시선만 심사위원 쪽으로 살짝', '턱을 살짝 들어 목 라인을 길게', '옆얼굴이 보이므로 입을 다물고 부드러운 미소'],
  back: ['정면 벽의 한 점을 보고 정수리를 위로', '고개를 숙이면 승모와 목 뒤가 뭉쳐 보여요', '더블 바이셉스는 고개를 살짝 젖히면 등 윗부분 결이 더 잘 보여요'],
};
const MANNER = ['포즈 사이 전환은 2~3초, 서두르지 않기', '호명된 포즈는 진행자 신호까지 버티기 (보통 5~10초)', '숨은 짧게 나눠 쉬고 복부는 계속 조이기', '라인업에서도 심사는 계속돼요: 릴랙스 자세에서도 힘을 유지'];

// 기록 (기기에 저장)
const STORE = 'gs_posing_v1';
const loadRec = () => { try { return { best: {}, hold: {}, plays: {}, log: [], ...JSON.parse(localStorage.getItem(STORE) || '{}') }; } catch { return { best: {}, hold: {}, plays: {}, log: [] }; } };
const saveRec = (r) => { try { localStorage.setItem(STORE, JSON.stringify(r)); } catch { /* 저장 공간 없음 */ } };

const speak = (text) => {
  try {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 1.05;
    window.speechSynthesis.speak(u);
  } catch { /* 음성 없음 */ }
};

const Dark = ({ children, className = '' }) => <div className={`bg-white/[0.06] border border-white/10 rounded-2xl ${className}`}>{children}</div>;
const H = ({ children, icon: Icon }) => <h4 className="flex items-center gap-1.5 text-[13px] font-black text-white mt-6 mb-2">{Icon && <Icon className="w-4 h-4" style={{ color: GOLD }} />}{children}</h4>;
const Chip = ({ on, onClick, children }) => (
  <button onClick={onClick} className={`flex-shrink-0 px-3 py-1.5 rounded-full text-[11px] font-black border transition-all active:scale-95 ${on ? 'text-neutral-950 border-transparent' : 'bg-white/5 text-neutral-300 border-white/10'}`} style={on ? { background: GOLD } : undefined}>{children}</button>
);

// ---------------- 각도 겹쳐 그리기 ----------------
const COLORS = { arms: '#3b82f6', pelvis: '#f97316', legs: '#22c55e' };
const arcPath = (a, b, c, r) => {
  const ta = Math.atan2(a.Y - b.Y, a.X - b.X), tc = Math.atan2(c.Y - b.Y, c.X - b.X);
  let d = tc - ta; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  const p1 = [b.X + r * Math.cos(ta), b.Y + r * Math.sin(ta)], p2 = [b.X + r * Math.cos(tc), b.Y + r * Math.sin(tc)];
  const tm = ta + d / 2;
  return { d: `M${b.X} ${b.Y} L${p1[0]} ${p1[1]} A${r} ${r} 0 0 ${d > 0 ? 1 : 0} ${p2[0]} ${p2[1]} Z`, lx: b.X + (r + 5.5) * Math.cos(tm), ly: b.Y + (r + 5.5) * Math.sin(tm) };
};
const Overlay = ({ P, groups, scale = 1, lines = true }) => {
  const ang = jointAngles(P, 0.6);
  const s = scale; // 확대할수록 선·글자 작게
  const sh = P.lSh, sr = P.rSh;
  return (
    <svg viewBox="0 0 100 150" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
      {lines && groups.includes('torso') && <>
        <line x1={sr.X} y1={sr.Y} x2={sh.X} y2={sh.Y} stroke="#facc15" strokeWidth={0.6 * s} />
        <line x1={P.rHip.X} y1={P.rHip.Y} x2={P.lHip.X} y2={P.lHip.Y} stroke="#facc15" strokeWidth={0.6 * s} />
        <line x1={(sh.X + sr.X) / 2} y1={(sh.Y + sr.Y) / 2} x2={(P.lHip.X + P.rHip.X) / 2} y2={(P.lHip.Y + P.rHip.Y) / 2} stroke="#facc15" strokeWidth={0.5 * s} strokeDasharray={`${1.5 * s} ${1 * s}`} />
      </>}
      {JOINTS.filter(j => groups.includes(j.group) && ang[j.key] != null).map(j => {
        const [a, b, c] = j.abc.map(n => P[n]);
        const col = COLORS[j.group];
        const { d, lx, ly } = arcPath(a, b, c, 4.5 * s);
        const t = `${Math.round(ang[j.key])}°`;
        return (
          <g key={j.key}>
            <line x1={a.X} y1={a.Y} x2={b.X} y2={b.Y} stroke={col} strokeWidth={0.8 * s} strokeLinecap="round" />
            <line x1={b.X} y1={b.Y} x2={c.X} y2={c.Y} stroke={col} strokeWidth={0.8 * s} strokeLinecap="round" />
            <path d={d} fill={`${col}55`} stroke={col} strokeWidth={0.45 * s} />
            <circle cx={b.X} cy={b.Y} r={0.9 * s} fill="white" stroke={col} strokeWidth={0.4 * s} />
            <rect x={lx - 4.6 * s} y={ly - 2.3 * s} width={9.2 * s} height={4.6 * s} rx={1.2 * s} fill="#0a0a0acc" />
            <text x={lx} y={ly + 1.25 * s} textAnchor="middle" fontSize={3.4 * s} fontWeight="900" fill="white">{t}</text>
          </g>
        );
      })}
    </svg>
  );
};
// 그림 + 겹침, box 가 있으면 그 부분만 정사각형으로 확대
const PhotoView = ({ id, box, groups, lines, onError, src }) => {
  const P = useMemo(() => refPoints(id), [id]);
  const inner = (
    <>
      <img src={src || posePhoto(id)} alt="" draggable={false} onError={onError} className="absolute inset-0 w-full h-full select-none" />
      {P && groups && <Overlay P={P} groups={groups} lines={lines} scale={box ? Math.max(0.45, box[2] / 100) : 1} />}
    </>
  );
  if (!box) return <div className="relative h-full aspect-[2/3] mx-auto">{inner}</div>;
  const [x, y, w] = box;
  return (
    <div className="relative w-full aspect-square overflow-hidden">
      <div className="absolute" style={{ width: `${10000 / w}%`, aspectRatio: '2 / 3', left: `${(-x / w) * 100}%`, top: `${(-150 * y) / w}%` }}>{inner}</div>
    </div>
  );
};

// ---------------- 포즈 상세 ----------------
const MODES = [['photo', '완성', Sparkles], ['angle', '각도', Ruler], ['steps', '단계', Layers], ['mistake', '실수', AlertTriangle], ['3d', '3D', ScanLine]];
const PoseScreen = ({ entry, division, profile, rec, onPractice, initialMode }) => {
  const id = entry.id;
  const pose = POSES[id];
  const P = useMemo(() => refPoints(id), [id]);
  const [mode, setMode] = useState(initialMode || 'angle');
  const [show, setShow] = useState(['arms', 'pelvis', 'legs', 'torso']);
  const [step, setStep] = useState(0);
  const [region, setRegion] = useState('arms');
  const [mis, setMis] = useState(0);
  const [bad, setBad] = useState({});
  const markBad = (k) => setBad(b => ({ ...b, [k]: true }));
  const hasSteps = STEP_READY.has(id);
  const cur = pose.steps[step];
  const ang = P ? jointAngles(P, 0.6) : {};
  const lines = P ? bodyLines(P, pose.view) : [];
  const reg = REGIONS.find(r => r.key === region);
  const misList = MISTAKES[id] || [];
  const m = misList[mis];
  const regSteps = pose.steps.map((s, i) => ({ ...s, i })).filter(s => s.g.some(g => reg.groups.includes(g)));
  const regAngles = [...JOINTS.filter(j => reg.groups.includes(j.group) && ang[j.key] != null).map(j => ({ label: j.label, val: ang[j.key], unit: '°' })), ...lines.filter(l => reg.groups.includes(l.group))];
  const best = rec.best[id];
  return (
    <div className="animate-fade-in">
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[10px] font-black px-2 py-0.5 rounded-md text-neutral-950" style={{ background: GOLD }}>{division.name} · {entry.no}</span>
        <span className="text-[10px] font-black bg-white/10 text-white px-2 py-0.5 rounded-md">{VIEW_LABEL[pose.view]}</span>
        {entry.note && <span className="text-[10px] font-black bg-amber-500/15 text-amber-300 px-2 py-0.5 rounded-md">{entry.note}</span>}
        {best != null && <span className="text-[10px] font-black bg-emerald-500/15 text-emerald-300 px-2 py-0.5 rounded-md">내 최고 {best}점</span>}
      </div>
      <h2 className="text-2xl font-black tracking-tight text-white mt-1.5">{pose.name}</h2>
      <p className="text-[11px] font-bold text-neutral-500">{pose.en}</p>
      <p className="text-xs font-bold text-neutral-300 leading-relaxed mt-2">{pose.summary}</p>

      {/* 보기 방식 */}
      <div className="flex bg-white/5 p-1 rounded-xl mt-3 gap-0.5">{MODES.map(([k, l, Icon]) => (
        <button key={k} onClick={() => setMode(k)} className={`flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-lg text-[10px] font-black transition-all ${mode === k ? 'bg-white text-neutral-950' : 'text-neutral-400'}`}><Icon className="w-3.5 h-3.5" />{l}</button>
      ))}</div>

      <div className="relative mt-2 rounded-3xl bg-gradient-to-b from-neutral-800 to-neutral-900 border border-white/10 overflow-hidden">
        {(mode === 'photo' || mode === 'angle') && <>
          <div className="h-[470px] p-3">{bad.photo ? <PosingFigure pose={pose} /> : <PhotoView id={id} groups={mode === 'angle' ? show : null} onError={() => markBad('photo')} />}</div>
          {mode === 'angle' && <div className="flex justify-center gap-1.5 pb-3 flex-wrap px-3">
            {[['arms', '팔·어깨', COLORS.arms], ['pelvis', '엉덩관절', COLORS.pelvis], ['legs', '무릎', COLORS.legs], ['torso', '어깨·골반선', '#facc15']].map(([g, l, c]) => (
              <button key={g} onClick={() => setShow(s => (s.includes(g) ? s.filter(x => x !== g) : [...s, g]))} className={`flex items-center gap-1 text-[10px] font-black px-2 py-1 rounded-full border ${show.includes(g) ? 'bg-white/10 border-white/20 text-white' : 'border-white/5 text-neutral-500'}`}><span className="w-2 h-2 rounded-full" style={{ background: c }} />{l}</button>
            ))}
          </div>}
        </>}
        {mode === 'steps' && <>
          <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-1">{cur.g.map(g => <span key={g} className="text-[10px] font-black bg-[#2563eb] text-white px-2 py-0.5 rounded-md">{GROUP_LABEL[g]}</span>)}</div>
          <div className="absolute top-3 right-3 z-10 text-[10px] font-black text-neutral-400">{step + 1} / {pose.steps.length}</div>
          <div className="h-[470px] p-3">
            {hasSteps && !bad['s' + step] ? <img key={step} src={stepPhoto(id, step)} alt="" draggable={false} onError={() => markBad('s' + step)} className="w-full h-full object-contain select-none animate-fade-in" />
              : canWebGL ? <Posing3D pose={pose} setGroups={groupsUntil(pose, step)} focusGroups={cur.g} marks={cur.m || []} profile={profile} />
              : <PosingFigure pose={pose} setGroups={groupsUntil(pose, step)} focusGroups={cur.g} marks={cur.m || []} />}
          </div>
        </>}
        {mode === 'mistake' && (misList.length ? <>
          <div className="grid grid-cols-2 gap-1 p-2">
            {[['바른 자세', posePhoto(id), 'ok'], ['실수', misImg(id, mis + 1), 'mis' + mis]].map(([l, src, k]) => (
              <div key={l} className="relative h-[300px] rounded-2xl bg-black/20">
                <span className={`absolute top-2 left-2 z-10 text-[10px] font-black px-2 py-0.5 rounded-md ${l === '실수' ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-white'}`}>{l === '실수' ? '✕ 실수' : '○ 바른 자세'}</span>
                {bad[k] ? <div className="h-full flex items-center justify-center text-center text-[11px] font-bold text-neutral-500 px-3">이 실수는 그림 대신<br />아래 설명으로 확인하세요</div>
                  : <img src={src} alt={l} onError={() => markBad(k)} className="w-full h-full object-contain p-1" />}
              </div>
            ))}
          </div>
          <div className="flex gap-1.5 px-3 pb-3 overflow-x-auto hide-scrollbar">{misList.map((x, i) => <Chip key={i} on={mis === i} onClick={() => setMis(i)}>{x.t}</Chip>)}</div>
        </> : <div className="h-40 flex items-center justify-center text-xs font-bold text-neutral-500">준비 중</div>)}
        {mode === '3d' && <div className="h-[470px] bg-[radial-gradient(ellipse_at_50%_20%,#2a2116_0%,#0a0a0a_70%)]">{canWebGL
          ? <React.Suspense fallback={<div className="h-full flex items-center justify-center text-xs font-black text-neutral-500">3D 무대 준비 중…</div>}><PoseStage3D id={id} view={pose.view} female={division.gender === 'female'} /></React.Suspense>
          : <PosingFigure pose={pose} />}</div>}
      </div>

      {/* 모드별 설명 */}
      {mode === 'steps' && <>
        <Dark className="mt-3 p-4 border-[#2563eb]/60"><div className="text-[11px] font-black text-blue-400 mb-1">{step + 1}단계 · {cur.t}</div><p className="text-sm font-bold text-neutral-100 leading-relaxed">{cur.d}</p></Dark>
        <div className="flex gap-2 mt-2">
          <button disabled={step === 0} onClick={() => setStep(s => s - 1)} className="flex-1 py-3 rounded-xl bg-white/10 text-white font-black text-sm disabled:opacity-30 active:scale-95">이전</button>
          <button disabled={step === pose.steps.length - 1} onClick={() => setStep(s => s + 1)} className="flex-[2] py-3 rounded-xl bg-[#2563eb] text-white font-black text-sm disabled:opacity-30 active:scale-95">다음 단계</button>
        </div>
        <div className="flex gap-1.5 overflow-x-auto hide-scrollbar mt-3 pb-1">{pose.steps.map((s, i) => (
          <button key={i} onClick={() => setStep(i)} className={`w-16 flex-shrink-0 rounded-xl overflow-hidden border ${i === step ? 'border-blue-500' : 'border-white/10'}`}>
            <div className="h-20 bg-neutral-800">{hasSteps ? <img src={stepPhoto(id, i, true)} alt="" loading="lazy" className="w-full h-full object-contain" /> : <PosingFigure pose={pose} setGroups={groupsUntil(pose, i)} focusGroups={s.g} marks={[]} />}</div>
            <div className="text-[9px] font-black text-neutral-300 py-0.5">{i + 1}. {s.t}</div>
          </button>
        ))}</div>
      </>}
      {mode === 'mistake' && m && (
        <Dark className="mt-3 p-4">
          <div className="text-sm font-black text-rose-300">✕ {m.t}</div>
          <p className="text-xs font-bold text-neutral-300 leading-relaxed mt-1"><b className="text-neutral-500">왜 감점? </b>{m.why}</p>
          <p className="text-xs font-bold text-emerald-300 leading-relaxed mt-1.5"><b className="text-emerald-500">고치는 법 </b>{m.fix}</p>
        </Dark>
      )}
      {mode === '3d' && <p className="text-[10px] font-bold text-neutral-500 mt-2 leading-relaxed">포즈 그림에서 AI(MediaPipe)가 읽은 관절 3D 위치대로 실제 사람 3D 모형(MakeHuman, CC0)을 세웠어요. 금색 호는 3D 관절 각도, 파란 점선은 시선 방향이에요. 깊이(앞뒤)는 추정값이라 조금 다를 수 있어요.</p>}
      {mode === 'angle' && <p className="text-[10px] font-bold text-neutral-500 mt-2 leading-relaxed">실사 그림에서 관절 위치를 AI(MediaPipe)로 읽어 잰 2D 각도예요. 카메라 각도에 따라 ±5° 정도 달라질 수 있어요.</p>}

      {/* 각도 카드 */}
      {P && <>
        <H icon={Ruler}>관절 각도 · 목표값</H>
        <div className="grid grid-cols-2 gap-1.5">{JOINTS.filter(j => ang[j.key] != null).map(j => (
          <Dark key={j.key} className="px-3 py-2 flex items-center gap-2">
            <span className="w-1.5 h-7 rounded-full" style={{ background: COLORS[j.group] }} />
            <div className="flex-1 min-w-0"><div className="text-[10px] font-bold text-neutral-400 truncate">{j.label}</div><div className="text-lg font-black text-white tabular-nums leading-none mt-0.5">{Math.round(ang[j.key])}°</div></div>
          </Dark>
        ))}</div>
        <Dark className="mt-1.5 px-3 py-1">{lines.map(l => (
          <div key={l.key} className="flex items-center gap-2 py-2 border-b border-white/5 last:border-0">
            <span className="flex-1 text-xs font-bold text-neutral-300">{l.label}</span>
            <span className="text-[10px] font-bold text-neutral-500">{l.note}</span>
            <span className="w-14 text-right text-sm font-black tabular-nums" style={{ color: GOLD }}>{l.unit === '×' ? l.val.toFixed(2) : Math.round(l.val)}{l.unit}</span>
          </div>
        ))}</Dark>
        <p className="text-[10px] font-bold text-neutral-500 mt-1.5">왼·오른쪽은 선수 기준이에요. 정면 그림에서는 선수의 왼쪽이 화면 오른쪽.</p>
      </>}

      {/* 부위별 정밀 분석 */}
      {P && <>
        <H icon={Eye}>부위별 정밀 분석</H>
        <div className="flex gap-1.5 overflow-x-auto hide-scrollbar pb-1">{REGIONS.map(r => <Chip key={r.key} on={region === r.key} onClick={() => setRegion(r.key)}>{r.label}</Chip>)}</div>
        <div className="mt-2 grid grid-cols-[42%_1fr] gap-2 items-start">
          <div className="rounded-2xl overflow-hidden bg-neutral-800 border border-white/10"><PhotoView id={id} box={regionBox(P, reg)} groups={reg.key === 'head' || reg.key === 'feet' ? [] : reg.groups.concat(reg.key === 'torso' ? ['torso'] : [])} /></div>
          <div className="space-y-1">
            {regAngles.length ? regAngles.map(a => (
              <div key={a.label} className="flex justify-between gap-1 bg-white/5 rounded-lg px-2 py-1.5"><span className="text-[10px] font-bold text-neutral-400 truncate">{a.label}</span><span className="text-xs font-black tabular-nums text-white">{a.unit === '×' ? a.val.toFixed(2) : Math.round(a.val)}{a.unit}</span></div>
            )) : <div className="text-[10px] font-bold text-neutral-500">이 부위는 각도보다 모양이 중요해요</div>}
          </div>
        </div>
        <div className="space-y-1.5 mt-2">
          {regSteps.map(s => (
            <Dark key={s.i} className="p-3"><div className="text-[11px] font-black" style={{ color: GOLD }}>{s.i + 1}단계 · {s.t}</div><p className="text-xs font-bold text-neutral-300 leading-relaxed mt-0.5">{s.d}</p></Dark>
          ))}
          {region === 'head' && <Dark className="p-3"><div className="text-[11px] font-black text-sky-300 mb-1">시선·표정 ({VIEW_LABEL[pose.view]} 포즈)</div>{GAZE[pose.view].map(t => <p key={t} className="text-xs font-bold text-neutral-300 leading-relaxed">• {t}</p>)}</Dark>}
        </div>
      </>}

      {!P && <><H icon={Eye}>시선·표정</H><Dark className="p-3">{GAZE[pose.view].map(t => <p key={t} className="text-xs font-bold text-neutral-300 leading-relaxed">• {t}</p>)}</Dark></>}

      <H icon={Lightbulb}>핵심 팁</H>
      <Dark className="p-3">{pose.tips.map(t => <p key={t} className="text-xs font-bold text-emerald-200 leading-relaxed">• {t}</p>)}</Dark>
      <H icon={AlertTriangle}>자주 하는 실수</H>
      <div className="space-y-1.5">{(misList.length ? misList : pose.mistakes.map(t => ({ t }))).map((x, i) => (
        <button key={x.t} onClick={() => { if (misList.length) { setMode('mistake'); setMis(i); } }} className="w-full text-left"><Dark className="p-3"><div className="text-xs font-black text-rose-300">✕ {x.t}</div>{x.fix && <p className="text-[11px] font-bold text-neutral-400 leading-relaxed mt-0.5">→ {x.fix}</p>}</Dark></button>
      ))}</div>

      <button onClick={() => onPractice(entry)} className="w-full mt-6 py-4 rounded-2xl text-neutral-950 font-black text-sm flex items-center justify-center gap-2 active:scale-95 shadow-[0_10px_30px_rgba(245,183,10,0.25)]" style={{ background: GOLD }}><Camera className="w-5 h-5" />카메라로 이 포즈 연습하기</button>
      <p className="text-[10px] font-bold text-neutral-600 leading-relaxed mt-4">세부 규정은 연맹(IFBB, NPC, NABBA, WNBF 등)과 대회마다 다를 수 있으니 출전 대회의 선수 안내서를 꼭 확인하세요.</p>
    </div>
  );
};

// ---------------- 카메라 포즈 거울 ----------------
const PoseMirror = ({ entry, rec, setRec }) => {
  const id = entry.id;
  const pose = POSES[id];
  const ref = useMemo(() => { const P = refPoints(id); return P ? jointAngles(P, 0.6) : null; }, [id]);
  const videoRef = useRef(null), canvasRef = useRef(null);
  const [status, setStatus] = useState('loading');
  const [ui, setUi] = useState({ score: 0, rows: [], tip: null, hold: 0, seen: false });
  const [voice, setVoice] = useState(true);
  const voiceRef = useRef(voice); voiceRef.current = voice;
  const bestRef = useRef({ score: 0, hold: 0 });
  useEffect(() => {
    let stream, raf, alive = true, last = 0, holdStart = 0, lastSpeak = 0, lastUi = 0;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } }, audio: false });
        if (!alive) return;
        const v = videoRef.current; v.srcObject = stream; await v.play();
        const lm = await loadPose('VIDEO');
        if (!alive) return;
        setStatus('ready');
        const loop = (t) => {
          if (!alive) return;
          raf = requestAnimationFrame(loop);
          if (t - last < 60 || v.readyState < 2) return;
          last = t;
          const res = lm.detectForVideo(v, nextTs());
          const L = res.landmarks?.[0];
          const c = canvasRef.current, g = c.getContext('2d');
          c.width = v.videoWidth; c.height = v.videoHeight;
          g.clearRect(0, 0, c.width, c.height);
          if (!L) { holdStart = 0; if (t - lastUi > 250) { lastUi = t; setUi(u => ({ ...u, seen: false, score: 0, hold: 0 })); } return; }
          const P = livePoints(L, v.videoHeight / v.videoWidth);
          const cmp = compare(ref, jointAngles(P, 0.5), pose.view !== 'front');
          const diffOf = {}; cmp.rows.forEach(r => { diffOf[r.key] = Math.abs(r.diff); });
          // 뼈대: 관절마다 맞으면 초록, 조금 틀리면 노랑, 많이 틀리면 빨강
          const col = (d) => (d == null ? '#ffffff99' : d < 12 ? '#22c55e' : d < 25 ? '#facc15' : '#ef4444');
          const jointOfLm = { 13: 'lEl', 14: 'rEl', 11: 'lSh', 12: 'rSh', 23: 'lHip', 24: 'rHip', 25: 'lKnee', 26: 'rKnee' };
          g.lineWidth = Math.max(4, c.width / 160); g.lineCap = 'round';
          BONES.forEach(([a, b]) => {
            const d = diffOf[jointOfLm[a]] ?? diffOf[jointOfLm[b]];
            g.strokeStyle = col(d);
            g.beginPath(); g.moveTo(L[a].x * c.width, L[a].y * c.height); g.lineTo(L[b].x * c.width, L[b].y * c.height); g.stroke();
          });
          Object.entries(jointOfLm).forEach(([i, k]) => {
            const p = L[i]; g.fillStyle = col(diffOf[k]);
            g.beginPath(); g.arc(p.x * c.width, p.y * c.height, Math.max(6, c.width / 90), 0, Math.PI * 2); g.fill();
          });
          // 버티기: 80점 이상 유지한 시간
          if (cmp.score >= 80) { if (!holdStart) holdStart = t; } else holdStart = 0;
          const hold = holdStart ? (t - holdStart) / 1000 : 0;
          bestRef.current = { score: Math.max(bestRef.current.score, cmp.score), hold: Math.max(bestRef.current.hold, hold) };
          const tip = feedbackOf(cmp.rows);
          if (voiceRef.current && tip && t - lastSpeak > 4000) { lastSpeak = t; speak(tip); }
          if (t - lastUi > 200) { lastUi = t; setUi({ score: cmp.score, rows: cmp.rows, tip, hold, seen: true }); }
        };
        raf = requestAnimationFrame(loop);
      } catch (e) {
        if (alive) setStatus(e?.name === 'NotAllowedError' ? 'denied' : 'error');
      }
    })();
    return () => {
      alive = false; cancelAnimationFrame(raf);
      stream?.getTracks().forEach(t => t.stop());
      try { window.speechSynthesis?.cancel(); } catch { /* 없음 */ }
      const b = bestRef.current;
      if (b.score > 0) {
        setRec(r => {
          const n = { ...r, best: { ...r.best, [id]: Math.max(r.best[id] || 0, b.score) }, hold: { ...r.hold, [id]: Math.max(r.hold[id] || 0, Math.round(b.hold * 10) / 10) }, plays: { ...r.plays, [id]: (r.plays[id] || 0) + 1 }, log: [{ id, score: b.score, hold: Math.round(b.hold * 10) / 10, at: Date.now() }, ...r.log].slice(0, 40) };
          saveRec(n); return n;
        });
      }
    };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const sc = ui.score;
  const tone = sc >= 80 ? 'text-emerald-400' : sc >= 60 ? 'text-amber-300' : 'text-rose-400';
  if (!ref) return <div className="text-center text-xs font-bold text-neutral-400 py-10">이 포즈는 기준 각도가 준비 중이에요</div>;
  return (
    <div>
      <div className="relative rounded-3xl overflow-hidden bg-black aspect-[3/4]">
        <video ref={videoRef} playsInline muted className="absolute inset-0 w-full h-full object-cover" style={{ transform: 'scaleX(-1)' }} />
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full object-cover" style={{ transform: 'scaleX(-1)' }} />
        <div className="absolute top-2 right-2 w-20 h-28 rounded-xl bg-black/50 border border-white/20 overflow-hidden"><img src={posePhoto(id, true)} alt="" className="w-full h-full object-contain" style={{ transform: pose.view === 'front' ? 'scaleX(-1)' : undefined }} /></div>
        <div className="absolute top-2 left-2 bg-black/60 rounded-2xl px-3 py-2">
          <div className={`text-4xl font-black tabular-nums leading-none ${tone}`}>{ui.seen ? sc : '--'}</div>
          <div className="text-[9px] font-black text-neutral-400 mt-0.5">일치 점수</div>
        </div>
        <div className="absolute bottom-2 left-2 right-2 flex items-end gap-2">
          <div className="flex-1 bg-black/60 rounded-2xl px-3 py-2 min-h-[44px] flex items-center">
            <span className="text-sm font-black text-white leading-snug">{status === 'loading' ? 'AI 자세 인식 준비 중… (처음 한 번 10~20MB)' : status === 'denied' ? '카메라 권한을 허용해 주세요' : status === 'error' ? '카메라를 열 수 없어요' : !ui.seen ? '몸 전체가 화면에 들어오게 2~3m 뒤로' : ui.tip || '좋아요! 그대로 버티세요 💪'}</span>
          </div>
          <div className="bg-black/60 rounded-2xl px-3 py-2 text-center"><Timer className="w-4 h-4 text-amber-300 mx-auto" /><div className="text-lg font-black text-white tabular-nums leading-none mt-0.5">{ui.hold.toFixed(1)}</div><div className="text-[8px] font-black text-neutral-400">버티기(초)</div></div>
        </div>
      </div>
      <div className="flex items-center justify-between mt-2">
        <span className="text-[10px] font-bold text-neutral-500">거울처럼 좌우 반전 · 영상은 휴대폰 밖으로 나가지 않아요</span>
        <button onClick={() => setVoice(v => !v)} className="flex items-center gap-1 text-[11px] font-black text-neutral-300 bg-white/10 px-2.5 py-1.5 rounded-lg">{voice ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}음성 코칭</button>
      </div>
      {ui.rows.length > 0 && (
        <div className="grid grid-cols-2 gap-1.5 mt-2">{ui.rows.map(r => {
          const d = Math.abs(r.diff), c = d < 12 ? 'bg-emerald-500' : d < 25 ? 'bg-amber-400' : 'bg-rose-500';
          return (
            <Dark key={r.key} className="px-3 py-2">
              <div className="flex items-center justify-between"><span className="text-[10px] font-bold text-neutral-400 truncate">{r.label}</span><span className={`w-2 h-2 rounded-full ${c}`} /></div>
              <div className="text-sm font-black text-white tabular-nums">{Math.round(r.you)}° <span className="text-[10px] text-neutral-500">/ 목표 {Math.round(r.ref)}°</span></div>
            </Dark>
          );
        })}</div>
      )}
      <Dark className="mt-3 p-3 flex items-center gap-3">
        <Trophy className="w-6 h-6" style={{ color: GOLD }} />
        <div className="text-xs font-bold text-neutral-300">이 포즈 최고 <b className="text-white">{rec.best[id] ?? '-'}점</b> · 최장 버티기 <b className="text-white">{rec.hold[id] ?? '-'}초</b> · 연습 {rec.plays[id] || 0}회</div>
      </Dark>
      <p className="text-[10px] font-bold text-neutral-500 mt-2 leading-relaxed">팔꿈치·어깨·엉덩관절·무릎 8개 각도를 기준 그림과 비교해요. 80점 이상을 유지하면 버티기 시간이 올라가요. 휴대폰은 가슴 높이에 세우고 몸 전체가 보이게 서세요.</p>
    </div>
  );
};

// ---------------- 무대 루틴 ----------------
const Stage = ({ division }) => {
  const list = division.poses;
  const [hold, setHold] = useState(8);
  const [run, setRun] = useState(false);
  const st = useRef({ i: -1, left: 0, phase: 'ready', done: false });
  const [, force] = useState(0);
  useEffect(() => {
    if (!run) return;
    const t = setInterval(() => {
      const s = st.current;
      if (s.left > 1) s.left -= 1;
      else if (s.phase === 'ready') { s.phase = 'hold'; s.left = hold; speak('지금! 수축'); }
      else if (s.i + 1 >= list.length) { s.done = true; setRun(false); speak('수고했어요. 루틴 끝'); }
      else { s.i += 1; s.phase = 'ready'; s.left = 3; speak(`${list[s.i].no}, ${POSES[list[s.i].id].name}`); }
      force(x => x + 1);
    }, 1000);
    return () => clearInterval(t);
  }, [run, hold, list]);
  const start = () => { st.current = { i: 0, left: 3, phase: 'ready', done: false }; speak(`${list[0].no}, ${POSES[list[0].id].name}`); setRun(true); force(x => x + 1); };
  const { i, left, done } = st.current;
  const phase = { current: st.current.phase };
  const cur = i >= 0 ? list[i] : null;
  return (
    <div>
      <Dark className="p-3">
        <div className="text-[11px] font-black" style={{ color: GOLD }}>실제 무대 진행</div>
        <ol className="mt-1 space-y-0.5">{division.flow.map((s, k) => <li key={k} className="text-[11px] font-bold text-neutral-300 leading-relaxed flex gap-1.5"><span className="font-black" style={{ color: GOLD }}>{k + 1}.</span>{s}</li>)}</ol>
      </Dark>
      <div className="flex items-center gap-2 mt-3">
        <span className="text-[11px] font-black text-neutral-400">포즈당 유지</span>
        {[5, 8, 10, 15].map(s => <Chip key={s} on={hold === s} onClick={() => setHold(s)}>{s}초</Chip>)}
      </div>
      <div className="mt-3 rounded-3xl bg-gradient-to-b from-neutral-800 to-black border border-white/10 overflow-hidden relative">
        <div className="h-[380px] p-3">{cur ? <img key={cur.id} src={posePhoto(cur.id)} alt="" className="w-full h-full object-contain animate-fade-in" /> : <div className="h-full flex flex-col items-center justify-center text-center"><Timer className="w-12 h-12 text-neutral-600" /><div className="text-sm font-black text-white mt-2">{division.name} 규정포즈 {list.length}개</div><div className="text-[11px] font-bold text-neutral-500 mt-1">진행자처럼 음성으로 포즈를 불러 줘요</div></div>}</div>
        {cur && <div className="absolute top-3 left-3 right-3 flex justify-between items-start">
          <div className="bg-black/70 rounded-xl px-3 py-1.5"><div className="text-[10px] font-black" style={{ color: GOLD }}>{cur.no} · {i + 1}/{list.length}</div><div className="text-sm font-black text-white">{POSES[cur.id].name}</div></div>
          <div className={`w-16 h-16 rounded-full flex flex-col items-center justify-center border-4 ${phase.current === 'hold' ? 'border-emerald-400 bg-emerald-500/20' : 'border-amber-400 bg-amber-500/20'}`}><div className="text-2xl font-black text-white tabular-nums leading-none">{left}</div><div className="text-[8px] font-black text-white/70">{phase.current === 'hold' ? '유지' : '준비'}</div></div>
        </div>}
        {cur && list[i + 1] && <div className="absolute bottom-3 right-3 bg-black/70 rounded-lg px-2 py-1 text-[10px] font-black text-neutral-300">다음: {POSES[list[i + 1].id].name}</div>}
      </div>
      <div className="flex gap-2 mt-3">
        {!run ? <button onClick={start} className="flex-1 py-3.5 rounded-2xl text-neutral-950 font-black text-sm flex items-center justify-center gap-1.5 active:scale-95" style={{ background: GOLD }}>{done ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4" />}{done ? '다시 하기' : cur ? '이어서 처음부터' : '루틴 시작'}</button>
          : <button onClick={() => { setRun(false); try { window.speechSynthesis?.cancel(); } catch { /* 없음 */ } }} className="flex-1 py-3.5 rounded-2xl bg-white/10 text-white font-black text-sm flex items-center justify-center gap-1.5 active:scale-95"><Pause className="w-4 h-4" />멈춤</button>}
      </div>
      <H icon={Sparkles}>무대 매너</H>
      <Dark className="p-3">{MANNER.map(t => <p key={t} className="text-xs font-bold text-neutral-300 leading-relaxed">• {t}</p>)}</Dark>
    </div>
  );
};

// ---------------- 기록 ----------------
const Records = ({ rec, onOpen }) => {
  const ids = Object.keys(rec.best).filter(id => POSES[id]).sort((a, b) => rec.best[b] - rec.best[a]);
  const avg = ids.length ? Math.round(ids.reduce((t, id) => t + rec.best[id], 0) / ids.length) : 0;
  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        {[[ids.length, '연습한 포즈'], [avg || '-', '평균 최고점'], [Object.values(rec.plays).reduce((a, b) => a + b, 0), '총 연습']].map(([v, l]) => (
          <Dark key={l} className="p-3 text-center"><div className="text-xl font-black text-white tabular-nums">{v}</div><div className="text-[10px] font-bold text-neutral-500">{l}</div></Dark>
        ))}
      </div>
      {!ids.length && <div className="text-center text-xs font-bold text-neutral-500 py-12">아직 연습 기록이 없어요.<br />연습 탭에서 카메라로 포즈를 맞춰 보세요.</div>}
      {ids.length > 0 && <>
        <H icon={Trophy}>포즈별 최고 기록</H>
        <div className="space-y-1.5">{ids.map(id => (
          <button key={id} onClick={() => onOpen(id)} className="w-full text-left"><Dark className="p-2 flex items-center gap-3">
            <div className="w-10 h-14 flex-shrink-0 rounded-lg bg-neutral-800 overflow-hidden"><img src={posePhoto(id, true)} alt="" className="w-full h-full object-contain" /></div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-black text-white truncate">{POSES[id].name}</div>
              <div className="h-1.5 bg-white/10 rounded-full mt-1.5 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${rec.best[id]}%`, background: rec.best[id] >= 80 ? '#22c55e' : GOLD }} /></div>
              <div className="text-[10px] font-bold text-neutral-500 mt-1">버티기 {rec.hold[id] || 0}초 · {rec.plays[id] || 0}회</div>
            </div>
            <div className="text-xl font-black tabular-nums" style={{ color: rec.best[id] >= 80 ? '#22c55e' : GOLD }}>{rec.best[id]}</div>
          </Dark></button>
        ))}</div>
        <H>최근 연습</H>
        <Dark className="px-3 py-1">{rec.log.slice(0, 12).map((l, k) => (
          <div key={k} className="flex items-center gap-2 py-2 border-b border-white/5 last:border-0 text-xs font-bold">
            <span className="flex-1 text-neutral-300 truncate">{POSES[l.id]?.name}</span>
            <span className="text-neutral-500">{new Date(l.at).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' })}</span>
            <span className="w-10 text-right font-black text-white tabular-nums">{l.score}점</span>
          </div>
        ))}</Dark>
      </>}
    </div>
  );
};

// ---------------- 종목·포즈 고르기 ----------------
const usePicker = (initialGender = 'male') => {
  const [gender, setGender] = useState(initialGender);
  const divisions = DIVISIONS.filter(d => d.gender === gender);
  const [divId, setDivId] = useState(divisions[0].id);
  const division = divisions.find(d => d.id === divId) || divisions[0];
  const switchGender = (g) => { setGender(g); setDivId(DIVISIONS.find(d => d.gender === g).id); };
  const picker = (
    <>
      <div className="flex bg-white/5 p-1 rounded-xl mb-2">{[['male', '남자'], ['female', '여자']].map(([g, l]) => (
        <button key={g} onClick={() => switchGender(g)} className={`flex-1 py-2 rounded-lg text-xs font-black transition-all ${gender === g ? 'bg-white text-neutral-950' : 'text-neutral-400'}`}>{l}</button>))}</div>
      <div className="flex gap-1.5 overflow-x-auto hide-scrollbar pb-1">{divisions.map(d => <Chip key={d.id} on={division.id === d.id} onClick={() => setDivId(d.id)}>{d.name}</Chip>)}</div>
    </>
  );
  return { division, picker, setGender: switchGender, setDivId };
};
const PoseGrid = ({ division, rec, onPick }) => (
  <div className="grid grid-cols-3 gap-2 mt-3">{division.poses.map(e => (
    <button key={e.id} onClick={() => onPick(e)} className="relative bg-gradient-to-b from-neutral-800 to-neutral-900 border border-white/10 rounded-2xl p-1.5 text-left active:scale-95 transition-transform">
      {rec.best[e.id] != null && <span className="absolute top-1.5 right-1.5 z-10 text-[9px] font-black bg-emerald-500 text-white px-1.5 rounded">{rec.best[e.id]}</span>}
      <div className="h-28"><img src={posePhoto(e.id, true)} alt="" loading="lazy" className="w-full h-full object-contain" /></div>
      <div className="px-1 pb-0.5"><div className="text-[10px] font-black" style={{ color: GOLD }}>{e.no}</div><div className="text-[11px] font-black text-white leading-tight">{POSES[e.id].name}</div></div>
    </button>
  ))}</div>
);

// ---------------- 앱 껍데기 ----------------
const NAV = [['poses', '포즈', Layers], ['practice', '연습', Camera], ['stage', '무대', Timer], ['records', '기록', Trophy]];
export const StudioApp = ({ onClose, profile, initial }) => {
  const [tab, setTab] = useState(initial?.tab || 'poses');
  const [open, setOpen] = useState(initial?.entry || null);
  const [practice, setPractice] = useState(null);
  const [rec, setRec] = useState(loadRec);
  const { division, picker, setGender, setDivId } = usePicker(initial?.gender || (profile?.gender === 'female' ? 'female' : 'male'));
  useEffect(() => { if (initial?.divId) { setGender(DIVISIONS.find(d => d.id === initial.divId)?.gender || 'male'); setDivId(initial.divId); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const scroller = useRef(null);
  useEffect(() => { scroller.current?.scrollTo(0, 0); }, [tab, open, practice]);
  const divOf = (id) => (division.poses.some(p => p.id === id) ? division : DIVISIONS.find(d => d.poses.some(p => p.id === id)));
  const entryOf = (id) => divOf(id).poses.find(p => p.id === id);
  const back = open || practice;
  // 휴대폰 뒤로 가기: 연습·포즈 상세 → 목록 → 포즈 탭 → 앱 닫기
  const { close, shellClass } = useAppInApp(onClose, () => {
    if (practice) { setPractice(null); return true; }
    if (open) { setOpen(null); return true; }
    if (tab !== 'poses') { setTab('poses'); return true; }
    return false;
  });
  const title = open ? POSES[open.id].name : practice ? `연습 · ${POSES[practice.id].name}` : NAV.find(n => n[0] === tab)[1];
  return createPortal(
    <div className="fixed inset-0 z-[90] flex justify-center sm:bg-black/50 sm:backdrop-blur-sm" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      {/* 컴퓨터·태블릿에서는 가운데 휴대폰 너비 창으로 */}
      <div className={`relative w-full sm:max-w-[560px] h-full bg-neutral-950 text-white flex flex-col sm:shadow-2xl sm:border-x sm:border-black/10 overflow-hidden ${shellClass}`}>
      <div className="flex items-center gap-2 px-4 pt-[max(env(safe-area-inset-top),12px)] pb-2.5 border-b border-white/10 bg-neutral-950/95 backdrop-blur">
        {back ? <button onClick={() => (practice ? setPractice(null) : setOpen(null))} aria-label="뒤로" className="p-1.5 -ml-1 rounded-full active:bg-white/10"><ChevronLeft className="w-6 h-6" /></button>
          : <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${GOLD}, #b45309)` }}><Trophy className="w-5 h-5 text-neutral-950" /></div>}
        <div className="flex-1 min-w-0">
          <div className="text-[10px] font-black tracking-widest leading-none" style={{ color: GOLD }}>POSING STUDIO</div>
          <div className="text-[17px] font-black tracking-tight truncate leading-tight mt-0.5">{tab === 'poses' && !back ? '대회 규정포즈' : title}</div>
        </div>
        <button onClick={close} aria-label="닫기" className="p-2 bg-white/10 rounded-full active:scale-90"><X className="w-5 h-5 text-neutral-300" /></button>
      </div>
      <div ref={scroller} className="flex-1 overflow-y-auto aia-scroll px-5 pt-3 pb-10">
        {practice ? <PoseMirror key={practice.id} entry={practice} rec={rec} setRec={setRec} />
          : open ? <PoseScreen key={open.id} initialMode={initial?.mode} entry={open} division={divOf(open.id)} profile={profile} rec={rec} onPractice={(e) => setPractice(e)} />
          : tab === 'poses' ? <>
            {picker}
            <Dark className="p-3 mt-2">
              <div className="text-[10px] font-black text-neutral-500">{division.en}</div>
              <p className="text-xs font-bold text-neutral-200 leading-relaxed mt-0.5"><span style={{ color: GOLD }}>심사 포인트 · </span>{division.judging}</p>
            </Dark>
            <PoseGrid division={division} rec={rec} onPick={setOpen} />
          </>
          : tab === 'practice' ? <>
            <Dark className="p-3 mb-3 flex gap-3 items-center"><Camera className="w-8 h-8 flex-shrink-0" style={{ color: GOLD }} /><p className="text-[11px] font-bold text-neutral-300 leading-relaxed">포즈를 고르면 카메라가 내 관절 각도를 실시간으로 재서 기준 포즈와 비교해요. 틀린 관절은 빨갛게, 맞으면 초록으로 표시되고 음성으로 고칠 곳을 알려 줘요.</p></Dark>
            {picker}
            <PoseGrid division={division} rec={rec} onPick={setPractice} />
          </>
          : tab === 'stage' ? <>{picker}<div className="mt-3"><Stage key={division.id} division={division} /></div></>
          : <Records rec={rec} onOpen={(id) => { setTab('poses'); setOpen(entryOf(id)); }} />}
      </div>
      <nav className="flex bg-neutral-950 border-t border-white/10 px-2 pt-1.5 pb-[max(env(safe-area-inset-bottom),8px)]">
        {NAV.map(([k, l, Icon]) => {
          const on = tab === k && !back;
          return (
            <button key={k} onClick={() => { setTab(k); setOpen(null); setPractice(null); }} className="flex-1 flex flex-col items-center gap-0.5 py-1 active:scale-90 transition-transform">
              <Icon className="w-5 h-5" style={{ color: on ? GOLD : tab === k ? '#a16207' : '#737373' }} strokeWidth={on ? 2.6 : 2} />
              <span className={`text-[10px] font-black ${tab === k ? 'text-white' : 'text-neutral-500'}`}>{l}</span>
            </button>
          );
        })}
      </nav>
      </div>
    </div>, document.body);
};

// 프로필 탭 입구
export const PosingStudioSection = ({ profile }) => {
  const [open, setOpen] = useState(null);
  const { division, picker } = usePicker(profile?.gender === 'female' ? 'female' : 'male');
  return (
    <div className="mb-6">
      <h3 className="text-sm font-black text-neutral-900 mb-3 flex items-center gap-1.5"><Trophy className="w-4 h-4 text-amber-500" /> 포징 스튜디오</h3>
      <div className="bg-neutral-950 rounded-2xl shadow-sm p-4 text-white">
        <button onClick={() => setOpen({ tab: 'poses', divId: division.id })} className="w-full flex items-center gap-3 text-left active:scale-[0.99] transition-transform">
          <div className="w-20 h-28 flex-shrink-0 rounded-xl overflow-hidden bg-gradient-to-b from-neutral-800 to-neutral-900 border border-white/10 relative">
            <img src={posePhoto('bb_fdb', true)} alt="" className="w-full h-full object-contain" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-black tracking-widest" style={{ color: GOLD }}>POSING STUDIO</div>
            <div className="text-sm font-black">대회 규정포즈 전용 앱</div>
            <p className="text-[11px] font-bold text-neutral-400 leading-relaxed mt-0.5">관절 각도를 실제로 잰 분석, 부위별 확대, 실수 비교, 카메라 포즈 거울, 무대 루틴 타이머</p>
            <span className="inline-flex items-center text-[11px] font-black text-neutral-950 px-2.5 py-1 rounded-lg mt-1.5" style={{ background: GOLD }}>앱 열기 <ChevronRight className="w-3.5 h-3.5" /></span>
          </div>
        </button>
        <div className="mt-3">{picker}</div>
        <PoseGrid division={division} rec={loadRec()} onPick={(e) => setOpen({ tab: 'poses', entry: e, divId: division.id })} />
        <div className="grid grid-cols-2 gap-2 mt-3">
          <button onClick={() => setOpen({ tab: 'practice', divId: division.id })} className="py-2.5 rounded-xl bg-white/10 text-xs font-black flex items-center justify-center gap-1.5 active:scale-95"><Camera className="w-4 h-4" style={{ color: GOLD }} />카메라 연습</button>
          <button onClick={() => setOpen({ tab: 'stage', divId: division.id })} className="py-2.5 rounded-xl bg-white/10 text-xs font-black flex items-center justify-center gap-1.5 active:scale-95"><Timer className="w-4 h-4" style={{ color: GOLD }} />무대 루틴</button>
        </div>
      </div>
      {open && <StudioApp initial={open} profile={profile} onClose={() => setOpen(null)} />}
    </div>
  );
};
