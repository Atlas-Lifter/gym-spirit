import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAppInApp } from './lib/appInApp.js';
import { X, ChevronRight, ChevronLeft, Search, Brain, Activity, Dumbbell, Flame, Sparkles, Home, BookOpen, GraduationCap, User, Star, Check, RotateCcw, Layers, Map as MapIcon, Trophy, ScanLine } from 'lucide-react';
import { BodyFigure } from './components/BodyMap.jsx';
import { ATLAS, JOINTS, MOVES, EX_MOVES, ROLE, analyzeMoves } from './data/muscleAtlas.js';
import { MUSCLES, MUSCLE_BY_ID, REGIONS, ZOOM, JOINT_ROM, PLANES, GLOSSARY, atlasImg, atlasThumb, atlasBase } from './data/atlasMuscles.js';
import { ATLAS_ZOOM, ATLAS_ZOOM_F } from './data/atlasZoom.js';
import { getExerciseMuscles } from './data/anatomy.js';
import { EXERCISE_OPTIONS, getExId } from './data/catalog.js';
import { POSES, DIVISIONS } from './posingData.js';
import { MUSCLES as POSE_MUSCLE_INFO, POSE_MUSCLES, SPOTS, anatImg } from './data/posingAnatomy.js';
import { useApp } from './appContext.js';

// 해부학 아틀라스 (앱 속 앱): 홈 · 근육 사전(50개, GPT 근육 그림) · 분석(움직임·운동·포즈) · 학습(플래시카드·퀴즈·가동범위·용어) · 내 몸(훈련 히트맵·균형)

const IDS = Object.keys(ATLAS); // 근육 지도·운동 기록용 기본 근육 21개
const exById = Object.fromEntries(EXERCISE_OPTIONS.map(e => [e.id, e]));
const REGION = Object.fromEntries(REGIONS.map(r => [r.key, r]));
// 기본 근육 → 아틀라스 대표 근육
const BASIC_TO = { pec_upper: 'pec_major', pec_lower: 'pec_major', delt_front: 'delt_ant', delt_side: 'delt_lat', delt_rear: 'delt_post', biceps: 'biceps', triceps: 'triceps', forearm: 'forearm_flex', abs: 'rectus_abd', obliques: 'ext_oblique', serratus: 'serratus_ant', lats: 'lats', traps: 'trapezius', midback: 'rhomboids', erectors: 'erector', glutes: 'glute_max', quads: 'rectus_femoris', adductors: 'adductors', hamstrings: 'biceps_fem', calves: 'gastrocnemius', tibialis: 'tibialis_ant' };

// 학습 기록 (기기에 저장)
const STORE = 'gs_atlas_v1';
const EMPTY = { seen: [], marks: [], known: [], quizBest: 0, quizPlays: 0 };
const loadStore = () => { try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(STORE) || '{}') }; } catch { return { ...EMPTY }; } };
const useStore = () => {
  const [s, set] = useState(loadStore);
  const up = (f) => set(p => { const n = { ...p, ...f(p) }; try { localStorage.setItem(STORE, JSON.stringify(n)); } catch { /* 저장 공간 없음 */ } return n; });
  return [s, up];
};
const toggle = (arr, id) => (arr.includes(id) ? arr.filter(x => x !== id) : [...arr, id]);

// 2:3 그림을 정사각형으로 잘라 보여 줌. box = [x%, y%, 너비%]
const Crop = ({ src, box, onError, className = '' }) => {
  const [x, y, w] = box;
  return (
    <div className={`relative w-full aspect-square overflow-hidden ${className}`}>
      <img src={src} alt="" onError={onError} draggable={false} loading="lazy" className="absolute select-none" style={{ width: `${10000 / w}%`, maxWidth: 'none', left: `${(-x / w) * 100}%`, top: `${(-150 * y) / w}%` }} />
    </div>
  );
};
// 앱 전체의 남·여 그림 선택
const GenderCtx = createContext('male');
const Atlas3D = React.lazy(() => import('./Atlas3D.jsx'));
const NO_3D = new Set(['lats', 'multifidus', 'ql', 'rectus_abd', 'int_oblique', 'transversus']);
let lastView = 'zoom'; // 다음 근육을 열 때도 같은 보기 유지
const zoomOf = (m, g) => (g === 'female' && ATLAS_ZOOM_F[m.id]) || ATLAS_ZOOM[m.id] || ZOOM[m.side][m.region] || [20, 20, 60];

// 근육 그림: 전신 또는 확대. 그림이 없으면 기본 근육 지도로 대신
const MusclePic = ({ id, zoom, gender: g0 }) => {
  const ctxG = useContext(GenderCtx);
  const gender = g0 || ctxG;
  const m = MUSCLE_BY_ID[id];
  // 여자 그림이 없으면 남자 그림, 그것도 없으면 기본 근육 지도
  const [fail, setFail] = useState(0);
  useEffect(() => setFail(0), [id, gender]);
  const g = gender === 'female' && fail === 0 ? 'female' : 'male';
  const next = () => setFail(f => (gender === 'female' && f === 0 ? 1 : 2));
  if (fail >= 2) return <div className="w-full h-full p-2"><BodyFigure gender={gender} side={m.side} idle="#e2e5ea" fillOf={(ids) => (ids.includes(m.map) ? '#e11d48' : null)} /></div>;
  if (zoom) return <Crop key={g} src={atlasImg(id, g)} box={zoomOf(m, g)} onError={next} />;
  return <img key={id + g} src={atlasImg(id, g)} alt={m.name} onError={next} draggable={false} className="w-full h-full object-contain select-none animate-fade-in" />;
};
const Thumb = ({ id, gender: g0, className = 'w-14 h-14' }) => {
  const ctxG = useContext(GenderCtx);
  const gender = g0 || ctxG;
  const m = MUSCLE_BY_ID[id];
  // 여자 작은 그림 → 남자 작은 그림 → 남자 기본 모형
  const tries = gender === 'female' ? [['t', 'female'], ['t', 'male'], ['b', 'male']] : [['t', 'male'], ['b', 'male']];
  const [step, setStep] = useState(0);
  useEffect(() => setStep(0), [id, gender]);
  const [kind, g] = tries[Math.min(step, tries.length - 1)];
  const err = () => setStep(s => s + 1);
  return (
    <div className={`${className} flex-shrink-0 rounded-xl overflow-hidden bg-gradient-to-b from-stone-50 to-stone-100 border border-stone-200/70`}>
      {kind === 't' ? <img key={g} src={atlasThumb(id, g)} alt="" loading="lazy" onError={err} className="w-full h-full object-cover" />
        : <Crop src={atlasBase(m.side, g)} box={zoomOf(m, g)} />}
    </div>
  );
};

const Chip = ({ on, onClick, children, color }) => (
  <button onClick={onClick} style={on && color ? { background: color, borderColor: color } : undefined} className={`flex-shrink-0 px-3 py-1.5 rounded-full text-[11px] font-black border transition-all active:scale-95 ${on ? 'bg-neutral-900 text-white border-neutral-900' : 'bg-white text-neutral-600 border-neutral-200'}`}>{children}</button>
);
const Seg = ({ items, value, onChange }) => (
  <div className="flex bg-neutral-200/60 p-1 rounded-xl mb-3">{items.map(([k, l]) => (
    <button key={k} onClick={() => onChange(k)} className={`flex-1 py-2 rounded-lg text-[12px] font-black transition-all ${value === k ? 'bg-white shadow-sm text-neutral-900' : 'text-neutral-500'}`}>{l}</button>))}</div>
);
const Card = ({ children, className = '' }) => <div className={`bg-white border border-neutral-100 rounded-2xl shadow-sm ${className}`}>{children}</div>;
const H = ({ children, right }) => <div className="flex items-end justify-between mt-5 mb-2"><h4 className="text-[13px] font-black text-neutral-800">{children}</h4>{right}</div>;

const RoleLegend = ({ roles = ['ago', 'syn', 'stab', 'ant'] }) => (
  <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 mt-2">
    {roles.map(r => <span key={r} className="flex items-center gap-1 text-[10px] font-bold text-slate-500"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: ROLE[r].color }} />{ROLE[r].label}</span>)}
  </div>
);
const BodyPair = ({ gender, colorOf, onPick, idle = '#e2e5ea', h = 'h-[300px]' }) => (
  <div className={`grid grid-cols-2 gap-1 ${h}`}>
    {['front', 'back'].map(side => (
      <div key={side} className="relative h-full">
        <BodyFigure gender={gender} side={side} idle={idle} fillOf={(ids) => { for (const id of ids) { const c = colorOf(id); if (c) return c; } return null; }} onPart={onPick ? (ids) => onPick(ids[0]) : undefined} />
        <span className="absolute bottom-0 left-1/2 -translate-x-1/2 text-[10px] font-black text-slate-400">{side === 'front' ? '앞' : '뒤'}</span>
      </div>
    ))}
  </div>
);
const MuscleTag = ({ id, role, onOpen }) => (
  <button onClick={() => onOpen(id)} className="inline-flex items-center gap-1 text-[11px] font-black px-2 py-1 rounded-lg bg-neutral-50 border border-neutral-100 active:scale-95">
    {role && <span className="w-2 h-2 rounded-full" style={{ background: ROLE[role].color }} />}{ATLAS[id]?.name.split(' (')[0]}
  </button>
);
const ExRow = ({ id, onGuide, sub }) => {
  const ex = exById[id]; if (!ex) return null;
  return (
    <button onClick={() => onGuide(id)} className="w-full flex items-center gap-2 py-2.5 border-b border-neutral-100 last:border-0 text-left active:bg-neutral-50">
      <div className="flex-1 min-w-0"><div className="text-xs font-black text-neutral-800 truncate">{ex.name}</div>{sub && <div className="text-[10px] font-bold text-neutral-400">{sub}</div>}</div>
      <span className="text-[10px] font-bold text-neutral-400">{ex.tool}</span>
      <ChevronRight className="w-3.5 h-3.5 text-neutral-300" />
    </button>
  );
};
const MuscleRow = ({ id, store, onOpen }) => {
  const m = MUSCLE_BY_ID[id];
  return (
    <button onClick={() => onOpen(id)} className="w-full flex items-center gap-3 py-2 text-left active:bg-neutral-50 rounded-xl">
      <Thumb id={id} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5"><span className="text-[13px] font-black text-neutral-900 truncate">{m.name}</span>{m.deep && <span className="text-[9px] font-black text-violet-600 bg-violet-50 px-1.5 py-0.5 rounded">깊은 근육</span>}</div>
        <div className="text-[10px] font-bold text-neutral-400 truncate">{m.en} · {REGION[m.region].name}</div>
      </div>
      {store.marks.includes(id) && <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />}
      {store.seen.includes(id) ? <Check className="w-4 h-4 text-emerald-500" /> : <ChevronRight className="w-4 h-4 text-neutral-300" />}
    </button>
  );
};

// ---------------- 근육 상세 ----------------
const MuscleDetail = ({ id, gender, store, setStore, onOpen, onGuide, sets }) => {
  const m = MUSCLE_BY_ID[id];
  const [view, setViewRaw] = useState(lastView === '3d' && NO_3D.has(id) ? 'zoom' : lastView);
  const setView = (v) => { lastView = v; setViewRaw(v); };
  const zoom = view === 'zoom';
  useEffect(() => { setStore(p => (p.seen.includes(id) ? {} : { seen: [...p.seen, id] })); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const marked = store.marks.includes(id);
  const same = MUSCLES.filter(x => x.region === m.region);
  const i = same.findIndex(x => x.id === id);
  const Row = ({ k, v }) => v ? <div className="flex gap-3 py-2.5 border-b border-neutral-100 last:border-0"><div className="w-14 flex-shrink-0 text-[10px] font-black text-neutral-400 pt-0.5">{k}</div><div className="text-xs font-bold text-neutral-800 leading-relaxed">{v}</div></div> : null;
  const Box = ({ tone, title, children }) => <div className={`rounded-2xl p-3.5 border ${tone}`}><div className="text-[11px] font-black mb-1 opacity-80">{title}</div><div className="text-xs font-bold leading-relaxed">{children}</div></div>;
  const week = sets[m.map] || 0;
  return (
    <div className="animate-fade-in">
      <div className="relative -mx-5 -mt-3 bg-gradient-to-b from-stone-100 via-stone-50 to-[#f6f7fb] pt-3 pb-2">
        {view === '3d'
          ? <React.Suspense fallback={<div className="h-[420px] flex items-center justify-center text-xs font-black text-neutral-400">3D 준비 중…</div>}><Atlas3D id={id} side={m.side} height={420} onPick={(n) => n !== id && onOpen(n)} /></React.Suspense>
          : <div className={`${zoom ? 'w-[78%]' : 'h-[400px] w-full'} mx-auto`}><MusclePic id={id} zoom={zoom} gender={gender} /></div>}
        <div className="absolute top-3 left-4 flex bg-white/90 backdrop-blur p-0.5 rounded-lg shadow-sm">{[['zoom', '확대'], ['full', '전신'], ...(NO_3D.has(id) ? [] : [['3d', '3D']])].map(([v, l]) => <button key={v} onClick={() => setView(v)} className={`px-2.5 py-1 rounded-md text-[11px] font-black ${view === v ? (v === '3d' ? 'bg-rose-500 text-white' : 'bg-neutral-900 text-white') : 'text-neutral-500'}`}>{l}</button>)}</div>
        <button onClick={() => setStore(p => ({ marks: toggle(p.marks, id) }))} aria-label="즐겨찾기" className="absolute top-3 right-4 p-2 bg-white/90 rounded-full shadow-sm active:scale-90"><Star className={`w-4 h-4 ${marked ? 'text-amber-400 fill-amber-400' : 'text-neutral-400'}`} /></button>
      </div>
      <div className="flex items-center gap-1.5 mt-2">
        <span className="text-[10px] font-black bg-neutral-900 text-white px-2 py-0.5 rounded-md">{REGION[m.region].name}</span>
        {m.deep && <span className="text-[10px] font-black text-violet-700 bg-violet-100 px-2 py-0.5 rounded-md">깊은 근육 · 위 근육을 걷어 내고 그림</span>}
      </div>
      <h3 className="text-2xl font-black tracking-tight mt-1.5">{m.name}</h3>
      <p className="text-xs font-bold text-neutral-400">{m.en}</p>
      {week > 0 && <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-black bg-orange-50 text-orange-600 px-2 py-1 rounded-lg"><Flame className="w-3.5 h-3.5" />최근 7일 이 부위 {week % 1 ? week.toFixed(1) : week}세트</div>}

      <Card className="mt-3 px-4 py-1">
        <Row k="모양" v={m.shape} />
        <Row k="기시" v={m.origin} />
        <Row k="정지" v={m.insertion} />
        <Row k="신경" v={m.nerve} />
        <Row k="혈관" v={m.blood} />
      </Card>

      <H>작용 · 이 근육이 수축하면</H>
      <div className="space-y-1.5">{m.actions.map((k, n) => MOVES[k] && (
        <div key={k} className="flex items-center gap-2 bg-white border border-neutral-100 rounded-xl px-3 py-2.5">
          <span className={`text-[10px] font-black px-1.5 py-0.5 rounded flex-shrink-0 ${n === 0 ? 'bg-rose-500 text-white' : 'bg-neutral-100 text-neutral-500'}`}>{n === 0 ? '주 작용' : '보조'}</span>
          <div className="min-w-0"><div className="text-xs font-black text-neutral-800">{MOVES[k].name}</div><div className="text-[10px] font-bold text-neutral-500">{MOVES[k].how}</div></div>
        </div>
      ))}</div>

      <div className="grid gap-2 mt-4">
        <Box tone="bg-indigo-50 border-indigo-100 text-indigo-900" title="✋ 직접 만져 보기">{m.palpate}</Box>
        <Box tone="bg-emerald-50 border-emerald-100 text-emerald-900" title="💪 훈련 포인트">{m.train}</Box>
        <Box tone="bg-sky-50 border-sky-100 text-sky-900" title="🧘 스트레칭">{m.stretch}</Box>
        <Box tone="bg-amber-50 border-amber-100 text-amber-900" title="⚠️ 부상·주의">{m.injury}</Box>
      </div>

      <H>대표 운동</H>
      <Card className="px-3">{m.best.length ? m.best.map(e => <ExRow key={e} id={e} onGuide={onGuide} sub={exById[e]?.target} />) : <div className="text-xs font-bold text-neutral-400 py-3">따로 훈련하기보다 다른 운동에서 함께 쓰여요</div>}</Card>

      <H>함께 알아 두면 좋은 근육</H>
      <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-1">{m.related.map(r => (
        <button key={r} onClick={() => onOpen(r)} className="w-24 flex-shrink-0 text-left active:scale-95 transition-transform">
          <Thumb id={r} className="w-24 h-24" />
          <div className="text-[11px] font-black mt-1 truncate">{MUSCLE_BY_ID[r].name}</div>
        </button>
      ))}</div>

      <div className="grid grid-cols-2 gap-2 mt-5">
        {[same[i - 1], same[i + 1]].map((x, k) => x ? (
          <button key={k} onClick={() => onOpen(x.id)} className={`flex items-center gap-1 bg-white border border-neutral-100 rounded-xl px-3 py-2.5 text-xs font-black active:scale-95 ${k ? 'justify-end' : ''}`}>
            {!k && <ChevronLeft className="w-4 h-4 text-neutral-400" />}<span className="truncate">{x.name}</span>{k ? <ChevronRight className="w-4 h-4 text-neutral-400" /> : null}
          </button>) : <div key={k} />)}
      </div>
    </div>
  );
};

// ---------------- 홈 ----------------
const dayIndex = () => { const d = new Date(); return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5); };
const HomeTab = ({ store, onOpen, go }) => {
  const gender = useContext(GenderCtx);
  const [q, setQ] = useState('');
  const today = MUSCLES[dayIndex() % MUSCLES.length];
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/\s/g, '');
    if (!s) return [];
    return MUSCLES.filter(m => (m.name + m.en + REGION[m.region].name + m.origin + m.insertion + m.nerve).toLowerCase().replace(/\s/g, '').includes(s));
  }, [q]);
  const pct = Math.round((store.seen.length / MUSCLES.length) * 100);
  const tools = [
    ['analysis', 'move', '움직임 분석', '관절 움직임별 주동·협응·길항근', Activity, 'from-blue-500 to-indigo-500'],
    ['analysis', 'ex', '운동 분석', '운동마다 쓰는 근육과 역할', Dumbbell, 'from-emerald-500 to-teal-500'],
    ['analysis', 'pose', '포즈 해부도', '대회 포즈 속 근육', Sparkles, 'from-rose-500 to-pink-500'],
    ['learn', 'cards', '플래시카드', '그림 보고 이름 외우기', Layers, 'from-amber-500 to-orange-500'],
    ['learn', 'quiz', '해부학 퀴즈', '10문제 · 최고 기록 저장', Brain, 'from-violet-500 to-purple-500'],
    ['learn', 'rom', '관절 가동범위', '정상 각도와 운동 면', MapIcon, 'from-cyan-500 to-sky-500'],
  ];
  return (
    <div>
      <div className="relative">
        <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="근육·부위·신경 검색" className="w-full pl-10 pr-3 py-3 rounded-2xl bg-white border border-neutral-200 text-sm font-bold outline-none focus:ring-2 focus:ring-rose-400" />
      </div>
      {q.trim() ? (
        <Card className="mt-3 px-2 py-1">{hits.length ? hits.map(m => <MuscleRow key={m.id} id={m.id} store={store} onOpen={onOpen} />) : <div className="text-center text-xs font-bold text-neutral-400 py-6">찾는 근육이 없어요</div>}</Card>
      ) : <>
        <button onClick={() => onOpen(today.id)} className="w-full mt-3 flex bg-gradient-to-br from-neutral-900 to-neutral-800 rounded-3xl overflow-hidden text-left active:scale-[0.99] transition-transform">
          <div className="flex-1 p-4 min-w-0">
            <div className="text-[10px] font-black text-rose-300 tracking-widest">오늘의 근육</div>
            <div className="text-xl font-black text-white mt-1">{today.name}</div>
            <div className="text-[10px] font-bold text-neutral-400">{today.en}</div>
            <p className="text-[11px] font-bold text-neutral-300 leading-relaxed mt-2 line-clamp-3">{today.palpate}</p>
            <span className="inline-flex items-center text-[11px] font-black text-white mt-2 bg-rose-500 px-2.5 py-1 rounded-lg">배우기 <ChevronRight className="w-3.5 h-3.5" /></span>
          </div>
          <div className="w-36 flex-shrink-0 bg-stone-100"><Thumb id={today.id} className="w-36 h-full !rounded-none !border-0" /></div>
        </button>

        <div className="grid grid-cols-3 gap-2 mt-3">
          {[[`${store.seen.length}/${MUSCLES.length}`, '공부한 근육', pct], [store.known.length, '외운 카드', null], [store.quizBest ? `${store.quizBest}/10` : '-', '퀴즈 최고', null]].map(([v, l, p]) => (
            <Card key={l} className="p-3 text-center">
              <div className="text-lg font-black tabular-nums">{v}</div><div className="text-[10px] font-bold text-neutral-400">{l}</div>
              {p != null && <div className="h-1 bg-neutral-100 rounded-full mt-1.5 overflow-hidden"><div className="h-full bg-rose-500 rounded-full" style={{ width: `${p}%` }} /></div>}
            </Card>
          ))}
        </div>

        <H>부위별로 보기</H>
        <div className="grid grid-cols-3 gap-2">{REGIONS.map(r => {
          const list = MUSCLES.filter(m => m.region === r.key);
          const side = list[0].side;
          const done = list.filter(m => store.seen.includes(m.id)).length;
          return (
            <button key={r.key} onClick={() => go('muscles', r.key)} className="bg-white border border-neutral-100 rounded-2xl overflow-hidden text-left shadow-sm active:scale-95 transition-transform">
              <div className="bg-gradient-to-b from-stone-100 to-stone-50"><Crop src={atlasBase(side, gender)} box={ZOOM[side][r.key] || ZOOM.back[r.key]} /></div>
              <div className="px-2 py-1.5"><div className="text-[12px] font-black">{r.name}</div><div className="text-[9px] font-bold text-neutral-400">{done}/{list.length} 공부</div></div>
            </button>
          );
        })}</div>

        {/* 3D 인체 모형 바로 열기 */}
        <button onClick={() => { lastView = '3d'; onOpen(NO_3D.has(today.id) ? 'delt_lat' : today.id); }} className="w-full mt-5 flex items-center gap-3 rounded-2xl p-3.5 text-left bg-gradient-to-r from-rose-600 to-red-700 text-white shadow-sm shadow-rose-200 active:scale-[0.99] transition-transform">
          <div className="w-11 h-11 flex-shrink-0 rounded-xl bg-white/15 flex items-center justify-center"><ScanLine className="w-6 h-6" /></div>
          <div className="flex-1 min-w-0"><div className="text-sm font-black">3D 인체 모형</div><div className="text-[10px] font-bold text-rose-100 leading-snug">실제 인체 데이터로 근육 44개를 360° 돌려 보고, 겉 근육을 걷어 깊은 근육까지</div></div>
          <ChevronRight className="w-5 h-5 text-white/70" />
        </button>

        <H>도구</H>
        <div className="grid grid-cols-2 gap-2">{tools.map(([tab, sub, l, d, Icon, g]) => (
          <button key={sub} onClick={() => go(tab, sub)} className="flex items-center gap-2.5 bg-white border border-neutral-100 rounded-2xl p-3 text-left shadow-sm active:scale-95 transition-transform">
            <div className={`w-9 h-9 flex-shrink-0 rounded-xl bg-gradient-to-br ${g} flex items-center justify-center`}><Icon className="w-4.5 h-4.5 text-white" /></div>
            <div className="min-w-0"><div className="text-[12px] font-black">{l}</div><div className="text-[9px] font-bold text-neutral-400 leading-tight">{d}</div></div>
          </button>
        ))}</div>

        {store.marks.length > 0 && <>
          <H>즐겨찾기</H>
          <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-1">{store.marks.map(id => MUSCLE_BY_ID[id] && (
            <button key={id} onClick={() => onOpen(id)} className="w-20 flex-shrink-0 text-left"><Thumb id={id} className="w-20 h-20" /><div className="text-[10px] font-black mt-1 truncate">{MUSCLE_BY_ID[id].name}</div></button>
          ))}</div>
        </>}
      </>}
    </div>
  );
};

// ---------------- 근육 사전 ----------------
const MusclesTab = ({ store, onOpen, region, setRegion, gender }) => {
  const [view, setView] = useState('list');
  const [side, setSide] = useState('front');
  const list = MUSCLES.filter(m => region === 'all' || m.region === region);
  return (
    <div>
      <Seg items={[['list', '목록'], ['map', '지도에서 찾기']]} value={view} onChange={setView} />
      {view === 'list' ? <>
        <div className="flex gap-1.5 overflow-x-auto hide-scrollbar pb-1 -mx-5 px-5">
          <Chip on={region === 'all'} onClick={() => setRegion('all')}>전체 {MUSCLES.length}</Chip>
          {REGIONS.map(r => <Chip key={r.key} on={region === r.key} onClick={() => setRegion(r.key)}>{r.name}</Chip>)}
        </div>
        <Card className="mt-2 px-2 py-1 divide-y divide-neutral-50">{list.map(m => <MuscleRow key={m.id} id={m.id} store={store} onOpen={onOpen} />)}</Card>
      </> : <>
        <div className="flex justify-center gap-1.5 mb-2">{[['front', '앞면'], ['back', '뒷면']].map(([s, l]) => <Chip key={s} on={side === s} onClick={() => setSide(s)}>{l}</Chip>)}</div>
        <div className="h-[420px] bg-gradient-to-b from-slate-50 to-slate-100 rounded-3xl border border-slate-200 p-2">
          <BodyFigure gender={gender} side={side} idle="#d9a49a" skin="#f1e4dc" fillOf={() => '#c9776b'} onPart={(ids) => BASIC_TO[ids[0]] && onOpen(BASIC_TO[ids[0]])} />
        </div>
        <p className="text-center text-[11px] font-bold text-slate-400 mt-1.5">근육을 누르면 그 부위의 대표 근육이 열려요</p>
      </>}
    </div>
  );
};

// ---------------- 움직임 분석 ----------------
const MoveTab = ({ gender, onOpen, onGuide }) => {
  const [joint, setJoint] = useState('shoulder');
  const list = Object.entries(MOVES).filter(([, m]) => m.joint === joint);
  const [sel, setSel] = useState('shoulder_flex');
  const key = MOVES[sel]?.joint === joint ? sel : list[0][0];
  const mv = MOVES[key];
  const role = analyzeMoves([key]);
  return (
    <div>
      <div className="flex gap-1.5 overflow-x-auto hide-scrollbar pb-1">{JOINTS.map(j => <Chip key={j.key} on={joint === j.key} onClick={() => setJoint(j.key)}>{j.name}</Chip>)}</div>
      <div className="flex gap-1.5 overflow-x-auto hide-scrollbar mt-2 pb-1">{list.map(([k, m]) => <Chip key={k} on={key === k} color="#4768ff" onClick={() => setSel(k)}>{m.name}</Chip>)}</div>
      <div className="mt-2 bg-white border-2 border-[#4768ff] rounded-2xl p-3">
        <div className="text-sm font-black">{mv.name}</div>
        <div className="text-xs font-bold text-neutral-600">{mv.how}</div>
      </div>
      <div className="mt-3 bg-gradient-to-b from-slate-50 to-slate-100 rounded-3xl border border-slate-200 p-2">
        <BodyPair gender={gender} colorOf={(id) => role[id] && ROLE[role[id]].color} onPick={(id) => onOpen(id)} />
        <RoleLegend />
      </div>
      <div className="mt-3 space-y-2">
        {['ago', 'syn', 'stab'].map(r => (mv[r].length > 0 && (
          <div key={r}><div className="text-[11px] font-black mb-1" style={{ color: ROLE[r].color }}>{ROLE[r].label} <span className="text-neutral-400 font-bold">· {ROLE[r].hint}</span></div>
            <div className="flex flex-wrap gap-1.5">{mv[r].map(id => <MuscleTag key={id} id={id} role={r} onOpen={onOpen} />)}</div></div>
        )))}
        {mv.opp && MOVES[mv.opp] && (
          <div><div className="text-[11px] font-black mb-1" style={{ color: ROLE.ant.color }}>길항근 <span className="text-neutral-400 font-bold">· 반대 움직임 "{MOVES[mv.opp].name}"의 주동근 (이 동작에서 늘어나요)</span></div>
            <div className="flex flex-wrap gap-1.5">{MOVES[mv.opp].ago.filter(id => !mv.ago.includes(id)).map(id => <MuscleTag key={id} id={id} role="ant" onOpen={onOpen} />)}</div></div>
        )}
      </div>
      {mv.ex.length > 0 && <>
        <h4 className="text-xs font-black text-neutral-500 mt-4 mb-1">이 움직임을 훈련하는 운동</h4>
        <div className="bg-white border border-neutral-100 rounded-2xl px-3 shadow-sm">{mv.ex.map(id => <ExRow key={id} id={id} onGuide={onGuide} />)}</div>
      </>}
    </div>
  );
};

// ---------------- 운동 분석 ----------------
const ExTab = ({ gender, onOpen, onGuide }) => {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState('sq');
  const hits = useMemo(() => {
    const s = q.trim().replace(/\s/g, '');
    const list = s ? EXERCISE_OPTIONS.filter(e => (e.name + e.target).replace(/\s/g, '').includes(s)) : EXERCISE_OPTIONS.filter(e => EX_MOVES[e.id]);
    return list.slice(0, 40);
  }, [q]);
  const ex = exById[sel];
  const { p = [], s = [] } = getExerciseMuscles(ex) || {};
  const moves = EX_MOVES[sel] || [];
  const role = moves.length ? analyzeMoves(moves) : {};
  p.forEach(id => { role[id] = 'ago'; });
  s.forEach(id => { if (!p.includes(id)) role[id] = 'syn'; }); // 운동마다 정해 둔 보조근이 우선
  const ordered = (r) => IDS.filter(id => role[id] === r);
  return (
    <div>
      <div className="relative">
        <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="운동 이름 검색 (예: 스쿼트, 컬)" className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-neutral-100 text-sm font-bold outline-none focus:ring-2 focus:ring-[#4768ff]" />
      </div>
      <div className="flex gap-1.5 overflow-x-auto hide-scrollbar mt-2 pb-1">{hits.map(e => <Chip key={e.id} on={sel === e.id} color="#4768ff" onClick={() => setSel(e.id)}>{e.name}</Chip>)}</div>
      {ex && <>
        <div className="mt-2 flex items-center gap-2 bg-white border-2 border-[#4768ff] rounded-2xl p-3">
          <div className="flex-1 min-w-0"><div className="text-sm font-black truncate">{ex.name}</div><div className="text-[11px] font-bold text-neutral-500">{ex.target} · {ex.tool}</div></div>
          <button onClick={() => onGuide(ex.id)} className="text-[11px] font-black text-white bg-[#4768ff] px-3 py-1.5 rounded-lg flex-shrink-0">자세 가이드</button>
        </div>
        <div className="mt-3 bg-gradient-to-b from-slate-50 to-slate-100 rounded-3xl border border-slate-200 p-2">
          <BodyPair gender={gender} colorOf={(id) => role[id] && ROLE[role[id]].color} onPick={onOpen} />
          <RoleLegend />
        </div>
        {moves.length > 0 && <>
          <h4 className="text-xs font-black text-neutral-500 mt-4 mb-2">관절 움직임 (올리는·미는 구간 기준)</h4>
          <div className="space-y-1.5">{moves.map(k => (
            <div key={k} className="bg-neutral-50 rounded-xl px-3 py-2"><div className="text-xs font-black text-neutral-800">{MOVES[k].name}</div><div className="text-[10px] font-bold text-neutral-500">{MOVES[k].how} · 주동근 {MOVES[k].ago.map(i => ATLAS[i].name.split(' (')[0]).join('·')}</div></div>
          ))}</div>
          <div className="mt-2 bg-violet-50 border border-violet-100 rounded-2xl p-3 text-[11px] font-bold text-violet-900 leading-relaxed">
            내리는 구간(신장성)에서는 같은 근육이 늘어나면서 무게를 버텨요. 천천히(2~3초) 내릴수록 근육이 받는 자극과 근성장 효과가 커져요.
          </div>
        </>}
        <div className="mt-3 space-y-2">
          {['ago', 'syn', 'stab', 'ant'].map(r => ordered(r).length > 0 && (
            <div key={r}><div className="text-[11px] font-black mb-1" style={{ color: ROLE[r].color }}>{ROLE[r].label} <span className="text-neutral-400 font-bold">· {ROLE[r].hint}</span></div>
              <div className="flex flex-wrap gap-1.5">{ordered(r).map(id => <MuscleTag key={id} id={id} role={r} onOpen={onOpen} />)}</div></div>
          ))}
        </div>
      </>}
    </div>
  );
};

// ---------------- 포즈 해부도 (대회 포즈를 근육 해부 모형으로) ----------------
const PoseTab = () => {
  const [gender, setGender] = useState('male');
  const divs = DIVISIONS.filter(d => d.gender === gender);
  const [divId, setDivId] = useState('bb');
  const div = divs.find(d => d.id === divId) || divs[0];
  const [sel, setSel] = useState(null);
  const [bad, setBad] = useState({});
  const entries = div.poses.filter(e => POSES[e.id] && !bad[e.id]);
  const cur = sel && POSES[sel] ? sel : entries[0]?.id;
  const pose = POSES[cur];
  const list = (POSE_MUSCLES[cur] || []).filter(k => POSE_MUSCLE_INFO[k]);
  const spots = SPOTS[cur] || {};
  return (
    <div>
      <div className="flex bg-neutral-100 p-1 rounded-xl mb-2">{[['male', '남자'], ['female', '여자']].map(([g, l]) => (
        <button key={g} onClick={() => { setGender(g); setDivId(DIVISIONS.find(d => d.gender === g).id); setSel(null); }} className={`flex-1 py-2 rounded-lg text-xs font-black ${gender === g ? 'bg-white shadow-sm' : 'text-neutral-400'}`}>{l}</button>))}</div>
      <div className="flex gap-1.5 overflow-x-auto hide-scrollbar pb-1">{divs.map(d => <Chip key={d.id} on={div.id === d.id} onClick={() => { setDivId(d.id); setSel(null); }}>{d.name}</Chip>)}</div>
      <div className="flex gap-1.5 overflow-x-auto hide-scrollbar mt-2 pb-1">{entries.map(e => <Chip key={e.id} on={cur === e.id} color="#e11d48" onClick={() => setSel(e.id)}>{POSES[e.id].name}</Chip>)}</div>
      {pose && <>
        <div className="mt-2 h-[440px] bg-gradient-to-b from-slate-50 to-slate-100 rounded-3xl border border-slate-200 p-3">
          <div className="relative h-full aspect-[2/3] mx-auto">
            <img key={cur} src={anatImg(cur)} alt={`${pose.name} 근육 해부도`} draggable={false} onError={() => setBad(b => ({ ...b, [cur]: true }))} className="w-full h-full object-contain select-none animate-fade-in" />
            {list.filter(k => spots[k]).map(k => (
              <span key={k} style={{ left: `${spots[k][0]}%`, top: `${spots[k][1]}%` }} className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[9px] font-black text-white bg-neutral-900/80 px-1.5 py-0.5 rounded-md shadow pointer-events-none">{POSE_MUSCLE_INFO[k].name}</span>
            ))}
          </div>
        </div>
        <h4 className="text-xs font-black text-neutral-500 mt-3 mb-2">{pose.name}에서 심사위원이 보는 근육</h4>
        <div className="space-y-2">{list.map((k, i) => (
          <div key={k} className="flex gap-3 p-3 rounded-2xl bg-neutral-50 border border-neutral-100">
            <div className={`w-6 h-6 flex-shrink-0 rounded-full flex items-center justify-center text-[11px] font-black ${i < 3 ? 'bg-rose-500 text-white' : 'bg-neutral-200 text-neutral-600'}`}>{i + 1}</div>
            <div className="min-w-0"><div className="text-[13px] font-black">{POSE_MUSCLE_INFO[k].name} <span className="text-[10px] font-bold text-neutral-400">{POSE_MUSCLE_INFO[k].en}</span></div>
              <p className="text-xs font-bold text-neutral-600 leading-relaxed mt-0.5">{POSE_MUSCLE_INFO[k].note}</p></div>
          </div>
        ))}</div>
      </>}
      {!pose && <div className="text-center text-xs font-bold text-neutral-400 py-10">이 종목의 해부도는 준비 중이에요</div>}
    </div>
  );
};

// ---------------- 내 훈련 히트맵 (최근 7일 근육별 세트) ----------------
const heatColor = (v, max) => {
  if (!v) return null;
  const t = Math.min(1, v / Math.max(max, 10));
  const c = [[254, 215, 170], [251, 146, 60], [220, 38, 38]];
  const [a, b, k] = t < 0.5 ? [c[0], c[1], t * 2] : [c[1], c[2], (t - 0.5) * 2];
  return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * k)).join(',')})`;
};
const HeatTab = ({ gender, sets, onOpen }) => {
  const max = Math.max(0, ...Object.values(sets));
  const sorted = IDS.map(id => [id, sets[id] || 0]).sort((a, b) => b[1] - a[1]);
  const low = sorted.filter(([, v]) => v < 4).map(([id]) => id);
  return (
    <div>
      <div className="bg-gradient-to-b from-slate-50 to-slate-100 rounded-3xl border border-slate-200 p-2">
        <BodyPair gender={gender} colorOf={(id) => heatColor(sets[id] || 0, max)} onPick={onOpen} />
        <div className="flex items-center justify-center gap-1.5 mt-2 text-[10px] font-bold text-slate-500">적음<span className="w-24 h-2 rounded-full" style={{ background: 'linear-gradient(90deg,#fed7aa,#fb923c,#dc2626)' }} />많음 · 주동근 1세트, 보조 0.5세트</div>
      </div>
      {max === 0 && <div className="mt-3 text-center text-xs font-bold text-neutral-400">최근 7일 운동 기록이 없어요. 운동을 기록하면 근육별로 칠해져요.</div>}
      {max > 0 && <>
        <h4 className="text-xs font-black text-neutral-500 mt-4 mb-2">근육별 세트 (최근 7일)</h4>
        <div className="space-y-1">{sorted.map(([id, v]) => (
          <button key={id} onClick={() => onOpen(id)} className="w-full flex items-center gap-2 text-left">
            <span className="w-24 text-[11px] font-black text-neutral-700 truncate">{ATLAS[id].name.split(' (')[0]}</span>
            <span className="flex-1 h-2.5 bg-neutral-100 rounded-full overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${max ? (v / max) * 100 : 0}%`, background: heatColor(v, max) || 'transparent' }} /></span>
            <span className="w-10 text-right text-[11px] font-black tabular-nums text-neutral-500">{v % 1 ? v.toFixed(1) : v}</span>
          </button>
        ))}</div>
        {low.length > 0 && <div className="mt-3 bg-amber-50 border border-amber-100 rounded-2xl p-3 text-[11px] font-bold text-amber-900 leading-relaxed">
          일주일에 근육당 10세트 안팎이 근성장에 효과적이에요. 적게 한 근육: {low.slice(0, 6).map(id => ATLAS[id].name.split(' (')[0]).join(', ')}
        </div>}
      </>}
    </div>
  );
};

// 최근 7일 근육별 세트 (완료한 본세트만, 주동근 1 · 보조 0.5)
const useWeekSets = (workouts) => useMemo(() => {
  const out = {};
  const today = new Date(); today.setHours(0, 0, 0, 0);
  for (let i = 0; i < 7; i++) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    (Array.isArray(workouts?.[key]) ? workouts[key] : []).forEach(ex => {
      const n = (ex.sets || []).filter(s => s?.completed && s.type !== 'W').length;
      if (!n) return;
      const { p = [], s = [] } = getExerciseMuscles(exById[String(getExId(ex))] || ex.exercise || ex) || {};
      p.forEach(id => { out[id] = (out[id] || 0) + n; });
      s.filter(id => !p.includes(id)).forEach(id => { out[id] = (out[id] || 0) + n * 0.5; });
    });
  }
  return out;
}, [workouts]);


// ---------------- 학습: 플래시카드 ----------------
const Flashcards = ({ store, setStore, onOpen }) => {
  const [region, setRegion] = useState('all');
  const deck = MUSCLES.filter(m => region === 'all' || m.region === region);
  const todo = deck.filter(m => !store.known.includes(m.id));
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  useEffect(() => { setI(0); setFlip(false); }, [region]);
  const card = todo.length ? todo[i % todo.length] : null;
  const next = (know) => { if (know) setStore(p => ({ known: [...new Set([...p.known, card.id])] })); else setI(n => n + 1); setFlip(false); };
  return (
    <div>
      <div className="flex gap-1.5 overflow-x-auto hide-scrollbar pb-1 -mx-5 px-5">
        <Chip on={region === 'all'} onClick={() => setRegion('all')}>전체</Chip>
        {REGIONS.map(r => <Chip key={r.key} on={region === r.key} onClick={() => setRegion(r.key)}>{r.name}</Chip>)}
      </div>
      <div className="flex justify-between text-[11px] font-black text-neutral-500 mt-2 mb-1.5"><span>외운 카드 {deck.length - todo.length}/{deck.length}</span><span>카드를 눌러 뒤집기</span></div>
      <div className="h-1.5 bg-neutral-200 rounded-full overflow-hidden mb-3"><div className="h-full bg-amber-500 rounded-full transition-all" style={{ width: `${((deck.length - todo.length) / deck.length) * 100}%` }} /></div>
      {card ? <>
        <button onClick={() => setFlip(f => !f)} className="w-full rounded-3xl overflow-hidden border border-neutral-200 bg-white shadow-sm text-left active:scale-[0.99] transition-transform">
          <div className="bg-gradient-to-b from-stone-100 to-stone-50"><div className="w-[80%] mx-auto"><MusclePic id={card.id} zoom /></div></div>
          {!flip ? <div className="p-4 text-center"><div className="text-base font-black">빛나는 근육의 이름은?</div><div className="text-[11px] font-bold text-neutral-400 mt-0.5">떠올려 본 뒤 눌러서 확인</div></div>
            : <div className="p-4 animate-fade-in">
              <div className="text-xl font-black">{card.name} <span className="text-xs font-bold text-neutral-400">{card.en}</span></div>
              <div className="text-xs font-bold text-neutral-600 leading-relaxed mt-2"><b className="text-neutral-400">기시</b> {card.origin}<br /><b className="text-neutral-400">정지</b> {card.insertion}<br /><b className="text-neutral-400">작용</b> {card.actions.map(k => MOVES[k]?.name).filter(Boolean).join(', ')}<br /><b className="text-neutral-400">신경</b> {card.nerve}</div>
              <span onClick={(e) => { e.stopPropagation(); onOpen(card.id); }} className="inline-flex items-center text-[11px] font-black text-rose-500 mt-2">자세히 <ChevronRight className="w-3.5 h-3.5" /></span>
            </div>}
        </button>
        <div className="grid grid-cols-2 gap-2 mt-3">
          <button onClick={() => next(false)} className="py-3 rounded-2xl bg-white border border-neutral-200 text-sm font-black active:scale-95">다시 볼게요</button>
          <button onClick={() => next(true)} className="py-3 rounded-2xl bg-neutral-900 text-white text-sm font-black active:scale-95">알아요 ✓</button>
        </div>
      </> : (
        <Card className="p-6 text-center">
          <Trophy className="w-10 h-10 text-amber-400 mx-auto" />
          <div className="text-base font-black mt-2">이 묶음을 다 외웠어요!</div>
          <button onClick={() => setStore(p => ({ known: p.known.filter(id => !deck.some(m => m.id === id)) }))} className="mt-3 inline-flex items-center gap-1 text-xs font-black text-neutral-600 bg-neutral-100 px-3 py-2 rounded-xl"><RotateCcw className="w-3.5 h-3.5" />처음부터 다시</button>
        </Card>
      )}
    </div>
  );
};

// ---------------- 학습: 퀴즈 (10문제) ----------------
const shuffle = (a) => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
const KINDS = {
  pic: { q: () => '빛나는 근육의 이름은?' },
  origin: { q: (m) => `기시(시작점)가 "${m.origin}"인 근육은?`, same: (a, b) => a.origin === b.origin },
  insertion: { q: (m) => `정지(끝점)가 "${m.insertion}"인 근육은?`, same: (a, b) => a.insertion === b.insertion },
  nerve: { q: (m) => `"${m.nerve}"이 지배하는 근육은?`, same: (a, b) => a.nerve.split(' ')[0] === b.nerve.split(' ')[0] },
  action: { q: (m) => `주 작용이 "${MOVES[m.actions[0]].name}"인 근육은?`, same: (a, b) => b.actions.includes(a.actions[0]) },
};
const makeRound = () => shuffle(MUSCLES).slice(0, 10).map((m, n) => {
  const kind = ['pic', 'pic', 'origin', 'insertion', 'nerve', 'action'][n % 6];
  const same = KINDS[kind].same || (() => false);
  const wrong = shuffle(MUSCLES.filter(x => x.id !== m.id && !same(m, x))).slice(0, 3);
  return { id: m.id, kind, opts: shuffle([m.id, ...wrong.map(x => x.id)]) };
});
const Quiz = ({ store, setStore, onOpen }) => {
  const [round, setRound] = useState(makeRound);
  const [n, setN] = useState(0);
  const [pick, setPick] = useState(null);
  const [ok, setOk] = useState(0);
  const done = n >= round.length;
  const q = round[n];
  const m = q && MUSCLE_BY_ID[q.id];
  const answer = (o) => { if (pick) return; setPick(o); if (o === q.id) setOk(k => k + 1); };
  const next = () => {
    setPick(null); setN(k => k + 1);
    if (n + 1 >= round.length) setStore(p => ({ quizBest: Math.max(p.quizBest, ok), quizPlays: p.quizPlays + 1 }));
  };
  const restart = () => { setRound(makeRound()); setN(0); setOk(0); setPick(null); };
  if (done) return (
    <Card className="p-6 text-center">
      <Trophy className={`w-12 h-12 mx-auto ${ok >= 8 ? 'text-amber-400' : 'text-neutral-300'}`} />
      <div className="text-3xl font-black mt-2 tabular-nums">{ok}<span className="text-base text-neutral-400">/10</span></div>
      <div className="text-xs font-bold text-neutral-500 mt-1">{ok >= 9 ? '해부학 마스터!' : ok >= 7 ? '훌륭해요' : ok >= 5 ? '절반 넘었어요' : '플래시카드로 복습해 봐요'} · 최고 {Math.max(store.quizBest, ok)}점</div>
      <button onClick={restart} className="mt-4 w-full py-3 rounded-2xl bg-neutral-900 text-white text-sm font-black">새 문제 10개</button>
    </Card>
  );
  return (
    <div>
      <div className="flex justify-between items-center text-[11px] font-black text-neutral-500 mb-1.5"><span>문제 {n + 1}/10</span><span className="text-emerald-600">맞힘 {ok}</span></div>
      <div className="h-1.5 bg-neutral-200 rounded-full overflow-hidden mb-3"><div className="h-full bg-violet-500 rounded-full transition-all" style={{ width: `${(n / 10) * 100}%` }} /></div>
      {q.kind === 'pic' && <div className="rounded-3xl overflow-hidden bg-gradient-to-b from-stone-100 to-stone-50 border border-neutral-200"><div className="w-[70%] mx-auto"><MusclePic id={q.id} zoom /></div></div>}
      <div className="text-[15px] font-black leading-snug mt-3">{KINDS[q.kind].q(m)}</div>
      <div className="grid grid-cols-2 gap-2 mt-3">{q.opts.map(o => {
        const st = !pick ? 'bg-white border-neutral-200' : o === q.id ? 'bg-emerald-500 text-white border-emerald-500' : o === pick ? 'bg-rose-500 text-white border-rose-500' : 'bg-white border-neutral-200 opacity-40';
        return <button key={o} onClick={() => answer(o)} className={`py-3.5 px-2 rounded-2xl border text-[13px] font-black active:scale-95 transition-all ${st}`}>{MUSCLE_BY_ID[o].name}</button>;
      })}</div>
      {pick && <div className="mt-3 bg-white border border-neutral-100 rounded-2xl p-3 text-xs font-bold text-neutral-700 leading-relaxed animate-fade-in">
        {pick === q.id ? '정답! ' : `정답은 ${m.name}. `}{m.name}: {m.origin} → {m.insertion}. {m.actions.map(k => MOVES[k]?.name).filter(Boolean).join(', ')}.
        <div className="grid grid-cols-2 gap-2 mt-2">
          <button onClick={() => onOpen(q.id)} className="py-2.5 rounded-xl bg-neutral-100 font-black">근육 보기</button>
          <button onClick={next} className="py-2.5 rounded-xl bg-violet-600 text-white font-black">{n + 1 >= 10 ? '결과 보기' : '다음 문제'}</button>
        </div>
      </div>}
    </div>
  );
};

// ---------------- 학습: 관절 가동범위 ----------------
const Arc = ({ deg }) => {
  const t = (Math.min(deg, 180) * Math.PI) / 180;
  const x = 20 + 16 * Math.cos(t), y = 20 - 16 * Math.sin(t);
  return (
    <svg viewBox="0 0 40 22" className="w-12 h-7 flex-shrink-0">
      <path d="M4 20 H36" stroke="#e5e7eb" strokeWidth="1.5" />
      {deg > 0 && <path d={`M20 20 L36 20 A16 16 0 0 0 ${x.toFixed(2)} ${y.toFixed(2)} Z`} fill="#06b6d433" stroke="#0891b2" strokeWidth="1.5" />}
      <circle cx="20" cy="20" r="2" fill="#0f172a" />
    </svg>
  );
};
const RomTab = () => (
  <div>
    <p className="text-[11px] font-bold text-neutral-500 leading-relaxed mb-2">건강한 성인의 평균 관절 가동범위예요 (미국정형외과학회 기준값). 이보다 많이 작으면 스트레칭·모빌리티가 필요해요.</p>
    <div className="space-y-2">{JOINT_ROM.map(j => (
      <Card key={j.joint} className="p-3">
        <div className="text-[13px] font-black mb-1">{j.joint}</div>
        {j.moves.map(([n, d]) => (
          <div key={n} className="flex items-center gap-2 py-1">
            <Arc deg={d} />
            <span className="flex-1 text-xs font-bold text-neutral-700">{n}</span>
            <span className="text-sm font-black tabular-nums text-cyan-700">{d}°</span>
          </div>
        ))}
      </Card>
    ))}</div>
    <H>운동 면 (Plane of motion)</H>
    <div className="space-y-2">{PLANES.map(p => (
      <Card key={p.name} className="p-3"><div className="text-[13px] font-black">{p.name} <span className="text-[10px] text-neutral-400">{p.en}</span></div><p className="text-xs font-bold text-neutral-600 leading-relaxed mt-0.5">{p.desc}</p></Card>
    ))}</div>
  </div>
);

const Glossary = () => {
  const [q, setQ] = useState('');
  const list = GLOSSARY.filter(([k, v]) => (k + v).includes(q.trim()));
  return (
    <div>
      <div className="relative mb-2"><Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="용어 검색" className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm font-bold outline-none" /></div>
      <Card className="px-4 py-1">{list.map(([k, v]) => (
        <div key={k} className="py-2.5 border-b border-neutral-100 last:border-0"><div className="text-xs font-black text-neutral-900">{k}</div><div className="text-[11px] font-bold text-neutral-500 leading-relaxed mt-0.5">{v}</div></div>
      ))}</Card>
    </div>
  );
};

// ---------------- 내 몸: 히트맵 + 균형 ----------------
const BAL = [
  { a: ['lats', 'midback', 'delt_rear', 'biceps'], b: ['pec_upper', 'pec_lower', 'delt_front', 'triceps'], la: '당기기', lb: '밀기', tip: '당기기가 밀기 이상이어야 어깨가 앞으로 말리지 않아요.', good: (r) => r >= 1 },
  { a: ['hamstrings', 'glutes'], b: ['quads'], la: '뒤 사슬 (햄·둔근)', lb: '대퇴사두', tip: '뒤 사슬이 사두의 60% 이상이면 무릎 부상 위험이 줄어요.', good: (r) => r >= 0.6 },
  { a: ['glutes', 'quads', 'hamstrings', 'adductors', 'calves', 'tibialis'], b: ['pec_upper', 'pec_lower', 'delt_front', 'delt_side', 'delt_rear', 'biceps', 'triceps', 'lats', 'midback', 'traps'], la: '하체', lb: '상체', tip: '하체 세트가 상체의 절반 이상이면 균형 잡힌 분할이에요.', good: (r) => r >= 0.5 },
];
const MeTab = ({ gender, sets, onOpen }) => {
  const sum = (ids) => ids.reduce((t, id) => t + (sets[id] || 0), 0);
  const any = Object.values(sets).some(Boolean);
  return (
    <div>
      <HeatTab gender={gender} sets={sets} onOpen={onOpen} />
      {any && <>
        <H>근육 균형 진단</H>
        <div className="space-y-2">{BAL.map(b => {
          const A = sum(b.a), B = sum(b.b), r = B ? A / B : A ? 9 : 0, ok = b.good(r);
          return (
            <Card key={b.la} className="p-3">
              <div className="flex justify-between text-[11px] font-black"><span className="text-indigo-600">{b.la} {A.toFixed(0)}</span><span className={ok ? 'text-emerald-600' : 'text-rose-500'}>{ok ? '좋아요' : '보충 필요'} · {r.toFixed(2)}</span><span className="text-orange-600">{B.toFixed(0)} {b.lb}</span></div>
              <div className="flex h-2.5 rounded-full overflow-hidden mt-1.5 bg-neutral-100"><div className="bg-indigo-500" style={{ width: `${(A / (A + B || 1)) * 100}%` }} /><div className="bg-orange-400 flex-1" /></div>
              <p className="text-[10px] font-bold text-neutral-500 mt-1.5">{b.tip}</p>
            </Card>
          );
        })}</div>
      </>}
    </div>
  );
};

// ---------------- 앱 껍데기 ----------------
const NAV = [['home', '홈', Home], ['muscles', '근육 사전', BookOpen], ['analysis', '분석', Activity], ['learn', '학습', GraduationCap], ['me', '내 몸', User]];
export const AtlasApp = ({ onClose, gender: g0, workouts, initial }) => {
  const { setGuideExerciseId } = useApp() || {};
  const [tab, setTab] = useState(initial?.tab || 'home');
  const [sub, setSub] = useState(initial?.sub || null);
  const [region, setRegion] = useState('all');
  const [stack, setStack] = useState(() => { if (initial?.view) lastView = initial.view; return initial?.muscle ? [initial.muscle] : []; });
  const [gender, setGender] = useState(g0 === 'female' ? 'female' : 'male');
  const [store, setStore] = useStore();
  const sets = useWeekSets(workouts);
  const scroller = useRef(null);
  const muscle = stack[stack.length - 1];
  useEffect(() => { scroller.current?.scrollTo(0, 0); }, [muscle, tab, sub]);
  const open = (id) => { const t = MUSCLE_BY_ID[id] ? id : BASIC_TO[id]; if (t) setStack(s => (s[s.length - 1] === t ? s : [...s, t])); };
  const go = (t, s) => { setStack([]); setTab(t); if (t === 'muscles') setRegion(s || 'all'); else setSub(s || null); };
  const guide = (id) => setGuideExerciseId?.(id);
  const aSub = sub && ['move', 'ex', 'pose'].includes(sub) ? sub : 'move';
  const lSub = sub && ['cards', 'quiz', 'rom', 'terms'].includes(sub) ? sub : 'cards';
  const showGender = !(tab === 'analysis' && aSub === 'pose' && !muscle);
  // 휴대폰 뒤로 가기: 근육 상세 → 목록 → 홈 → 앱 닫기
  const { close, shellClass } = useAppInApp(onClose, () => {
    if (stack.length) { setStack(s => s.slice(0, -1)); return true; }
    if (tab !== 'home') { go('home'); return true; }
    return false;
  });
  const title = muscle ? MUSCLE_BY_ID[muscle].name : NAV.find(n => n[0] === tab)[1];
  return createPortal(
    <GenderCtx.Provider value={gender}><div className="fixed inset-0 z-[90] flex justify-center sm:bg-black/50 sm:backdrop-blur-sm" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      {/* 컴퓨터·태블릿에서는 가운데 휴대폰 너비 창으로 */}
      <div className={`relative w-full sm:max-w-[560px] h-full bg-[#f6f7fb] text-neutral-900 flex flex-col sm:shadow-2xl sm:border-x sm:border-black/10 overflow-hidden ${shellClass}`}>
      <div className="flex items-center gap-2 px-4 pt-[max(env(safe-area-inset-top),12px)] pb-2.5 bg-white/90 backdrop-blur border-b border-neutral-100">
        {muscle ? <button onClick={() => setStack(s => s.slice(0, -1))} aria-label="뒤로" className="p-1.5 -ml-1 rounded-full active:bg-neutral-100"><ChevronLeft className="w-6 h-6" /></button>
          : <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-red-700 flex items-center justify-center shadow-sm"><Activity className="w-5 h-5 text-white" /></div>}
        <div className="flex-1 min-w-0">
          <div className="text-[10px] font-black text-rose-500 tracking-widest leading-none">ANATOMY ATLAS</div>
          <div className="text-[17px] font-black tracking-tight truncate leading-tight mt-0.5">{tab === 'home' && !muscle ? '해부학 아틀라스' : title}</div>
        </div>
        {showGender && <div className="flex bg-neutral-100 p-0.5 rounded-lg">{[['male', '남'], ['female', '여']].map(([k, l]) => <button key={k} onClick={() => setGender(k)} className={`px-2.5 py-1 rounded-md text-[11px] font-black ${gender === k ? 'bg-white shadow-sm' : 'text-neutral-400'}`}>{l}</button>)}</div>}
        <button onClick={close} aria-label="닫기" className="p-2 bg-neutral-100 rounded-full active:scale-90"><X className="w-5 h-5 text-neutral-500" /></button>
      </div>
      <div ref={scroller} className="flex-1 overflow-y-auto aia-scroll px-5 pt-3 pb-8">
        {muscle ? <MuscleDetail key={muscle} id={muscle} gender={gender} store={store} setStore={setStore} onOpen={open} onGuide={guide} sets={sets} />
          : tab === 'home' ? <HomeTab store={store} onOpen={open} go={go} />
          : tab === 'muscles' ? <MusclesTab store={store} onOpen={open} region={region} setRegion={setRegion} gender={gender} />
          : tab === 'analysis' ? <>
            <Seg items={[['move', '움직임'], ['ex', '운동'], ['pose', '포즈 해부도']]} value={aSub} onChange={setSub} />
            {aSub === 'move' ? <MoveTab gender={gender} onOpen={open} onGuide={guide} /> : aSub === 'ex' ? <ExTab gender={gender} onOpen={open} onGuide={guide} /> : <PoseTab />}
          </>
          : tab === 'learn' ? <>
            <Seg items={[['cards', '카드'], ['quiz', '퀴즈'], ['rom', '가동범위'], ['terms', '용어']]} value={lSub} onChange={setSub} />
            {lSub === 'cards' ? <Flashcards store={store} setStore={setStore} onOpen={open} /> : lSub === 'quiz' ? <Quiz store={store} setStore={setStore} onOpen={open} /> : lSub === 'rom' ? <RomTab /> : <Glossary />}
          </>
          : <MeTab gender={gender} sets={sets} onOpen={open} />}
      </div>
      <nav className="flex bg-white border-t border-neutral-100 px-2 pt-1.5 pb-[max(env(safe-area-inset-bottom),8px)]">
        {NAV.map(([k, l, Icon]) => {
          const on = tab === k && !muscle;
          return (
            <button key={k} onClick={() => go(k, k === 'muscles' ? region : null)} className="flex-1 flex flex-col items-center gap-0.5 py-1 active:scale-90 transition-transform">
              <Icon className={`w-5 h-5 ${on ? 'text-rose-500' : tab === k ? 'text-rose-300' : 'text-neutral-400'}`} strokeWidth={on ? 2.6 : 2} />
              <span className={`text-[10px] font-black ${tab === k ? 'text-neutral-900' : 'text-neutral-400'}`}>{l}</span>
            </button>
          );
        })}
      </nav>
      </div>
    </div></GenderCtx.Provider>, document.body);
};

// 프로필 탭에 들어가는 입구
export const AnatomySection = ({ profile, workouts }) => {
  const [open, setOpen] = useState(null);
  const items = [
    [{ tab: 'muscles' }, '근육 사전', `${MUSCLES.length}개 근육 그림`],
    [{ tab: 'analysis', sub: 'move' }, '움직임 분석', '주동·협응·길항근'],
    [{ tab: 'analysis', sub: 'ex' }, '운동 분석', '운동별 근육 역할'],
    [{ tab: 'learn', sub: 'cards' }, '플래시카드', '그림 보고 외우기'],
    [{ tab: 'learn', sub: 'quiz' }, '퀴즈', '10문제 도전'],
    [{ tab: 'me' }, '내 몸', '훈련 히트맵·균형'],
  ];
  return (
    <div className="mb-6">
      <h3 className="text-sm font-black text-neutral-900 mb-3 flex items-center gap-1.5"><Activity className="w-4 h-4 text-rose-500" /> 해부학 아틀라스</h3>
      <div className="bg-white border border-neutral-100 rounded-2xl shadow-sm p-4">
        <button onClick={() => setOpen({ tab: 'home' })} className="w-full flex items-center gap-3 text-left active:scale-[0.99] transition-transform">
          <div className="w-20 h-28 flex-shrink-0 rounded-xl overflow-hidden bg-gradient-to-b from-stone-100 to-stone-50 border border-stone-200/60">
            <img src={atlasImg('delt_lat')} onError={(e) => { e.currentTarget.src = anatImg('bb_front_relax'); }} alt="" className="w-full h-full object-contain" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-black text-rose-500 tracking-widest">ANATOMY ATLAS</div>
            <div className="text-sm font-black">근육 {MUSCLES.length}개를 그림으로 배우는 해부학 앱</div>
            <p className="text-[11px] font-bold text-neutral-500 leading-relaxed mt-0.5">깊은 회전근개·장요근까지. 기시·정지·신경, 만져 보는 법, 운동·스트레칭, 퀴즈와 플래시카드</p>
            <span className="inline-flex items-center text-[11px] font-black text-white bg-rose-500 px-2.5 py-1 rounded-lg mt-1.5">앱 열기 <ChevronRight className="w-3.5 h-3.5" /></span>
          </div>
        </button>
        <div className="grid grid-cols-3 gap-1.5 mt-3">
          {items.map(([to, l, d]) => (
            <button key={l} onClick={() => setOpen(to)} className="text-left bg-neutral-50 border border-neutral-100 rounded-xl p-2 active:scale-95 transition-transform">
              <div className="text-[11px] font-black text-neutral-800">{l}</div>
              <div className="text-[9px] font-bold text-neutral-400 leading-tight mt-0.5">{d}</div>
            </button>
          ))}
        </div>
      </div>
      {open && <AtlasApp initial={open} onClose={() => setOpen(null)} gender={profile?.gender} workouts={workouts} />}
    </div>
  );
};
