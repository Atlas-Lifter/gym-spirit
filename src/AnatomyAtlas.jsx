import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ChevronRight, Search, Brain, Activity, Dumbbell, Map as MapIcon, Flame, Sparkles, ChevronLeft } from 'lucide-react';
import { BodyFigure } from './components/BodyMap.jsx';
import { ATLAS, JOINTS, MOVES, EX_MOVES, ROLE, analyzeMoves, movesOfMuscle } from './data/muscleAtlas.js';
import { getExerciseMuscles } from './data/anatomy.js';
import { EXERCISE_OPTIONS, getExId } from './data/catalog.js';
import { POSES, DIVISIONS } from './posingData.js';
import { MUSCLES as POSE_MUSCLE_INFO, POSE_MUSCLES, SPOTS, anatImg } from './data/posingAnatomy.js';
import { useApp } from './appContext.js';

// 근육 해부학: 근육 지도 · 근육 상세 · 움직임 분석 · 운동 분석 · 포즈 해부도 · 훈련 히트맵 · 퀴즈

const IDS = Object.keys(ATLAS);
const exById = Object.fromEntries(EXERCISE_OPTIONS.map(e => [e.id, e]));
const exercisesFor = (id, role = 'p') => EXERCISE_OPTIONS.filter(e => (getExerciseMuscles(e)[role] || []).includes(id));

const TABS = [
  ['map', '근육 지도', MapIcon],
  ['move', '움직임 분석', Activity],
  ['ex', '운동 분석', Dumbbell],
  ['pose', '포즈 해부도', Sparkles],
  ['heat', '내 훈련', Flame],
  ['quiz', '퀴즈', Brain],
];

// 앞·뒤 근육 지도 한 쌍 (색은 colorOf(id))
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

const Chip = ({ on, onClick, children, color }) => (
  <button onClick={onClick} style={on && color ? { background: color, borderColor: color } : undefined} className={`flex-shrink-0 px-3 py-1.5 rounded-full text-[11px] font-black border transition-all active:scale-95 ${on ? 'bg-neutral-900 text-white border-neutral-900' : 'bg-white text-neutral-600 border-neutral-200'}`}>{children}</button>
);

const RoleLegend = ({ roles = ['ago', 'syn', 'stab', 'ant'] }) => (
  <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 mt-2">
    {roles.map(r => <span key={r} className="flex items-center gap-1 text-[10px] font-bold text-slate-500"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: ROLE[r].color }} />{ROLE[r].label}</span>)}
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
    <button onClick={() => onGuide(id)} className="w-full flex items-center gap-2 py-2 border-b border-neutral-100 last:border-0 text-left active:bg-neutral-50">
      <div className="flex-1 min-w-0"><div className="text-xs font-black text-neutral-800 truncate">{ex.name}</div>{sub && <div className="text-[10px] font-bold text-neutral-400">{sub}</div>}</div>
      <span className="text-[10px] font-bold text-neutral-400">{ex.tool}</span>
      <ChevronRight className="w-3.5 h-3.5 text-neutral-300" />
    </button>
  );
};

// ---------------- 근육 상세 ----------------
const MuscleDetail = ({ id, gender, onBack, onOpen, onGuide, weekSets }) => {
  const m = ATLAS[id];
  const moves = movesOfMuscle(id);
  const prim = exercisesFor(id, 'p').slice(0, 8);
  const Row = ({ k, v }) => v ? <div className="py-2 border-b border-neutral-100 last:border-0"><div className="text-[10px] font-black text-neutral-400 mb-0.5">{k}</div><div className="text-xs font-bold text-neutral-800 leading-relaxed">{v}</div></div> : null;
  return (
    <div className="animate-fade-in">
      <button onClick={onBack} className="flex items-center gap-0.5 text-[11px] font-black text-[#4768ff] mb-2"><ChevronLeft className="w-4 h-4" />근육 지도</button>
      <div className="flex gap-3 items-start">
        <div className="w-28 h-44 flex-shrink-0 bg-slate-50 rounded-2xl border border-slate-100 p-1">
          <BodyFigure gender={gender} side={m.side} idle="#e2e5ea" fillOf={(ids) => (ids.includes(id) ? '#e11d48' : null)} />
        </div>
        <div className="min-w-0 flex-1">
          <span className="text-[10px] font-black bg-neutral-900 text-white px-2 py-0.5 rounded-md">{m.group}</span>
          <h3 className="text-lg font-black leading-tight mt-1">{m.name}</h3>
          <p className="text-[11px] font-bold text-neutral-400">{m.en}</p>
          <p className="text-xs font-bold text-neutral-600 leading-relaxed mt-1.5">{m.about}</p>
          {weekSets != null && <div className="mt-2 inline-flex text-[11px] font-black bg-orange-50 text-orange-600 px-2 py-1 rounded-lg">최근 7일 {weekSets}세트</div>}
        </div>
      </div>

      <div className="mt-4 bg-white border border-neutral-100 rounded-2xl px-4 py-1 shadow-sm">
        <Row k="기시 (시작점)" v={m.origin} />
        <Row k="정지 (끝점)" v={m.insertion} />
        <Row k="신경" v={m.nerve} />
        <Row k="일상에서 쓰는 곳" v={m.daily} />
      </div>

      <h4 className="text-xs font-black text-neutral-500 mt-4 mb-2">하는 일 (관절 움직임)</h4>
      <div className="space-y-1.5">
        {moves.map(mv => (
          <div key={mv.key} className="flex items-center gap-2 bg-neutral-50 rounded-xl px-3 py-2">
            <span className="text-[10px] font-black px-1.5 py-0.5 rounded text-white flex-shrink-0" style={{ background: ROLE[mv.role].color }}>{ROLE[mv.role].label}</span>
            <div className="min-w-0"><div className="text-xs font-black text-neutral-800">{mv.name}</div><div className="text-[10px] font-bold text-neutral-500">{mv.how}</div></div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-2">
        <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-3"><div className="text-[11px] font-black text-emerald-700 mb-1">훈련 팁</div><p className="text-xs font-bold text-emerald-900 leading-relaxed">{m.train}</p></div>
        <div className="bg-sky-50 border border-sky-100 rounded-2xl p-3"><div className="text-[11px] font-black text-sky-700 mb-1">스트레칭</div><p className="text-xs font-bold text-sky-900 leading-relaxed">{m.stretch}</p></div>
        <div className="bg-amber-50 border border-amber-100 rounded-2xl p-3"><div className="text-[11px] font-black text-amber-700 mb-1">주의</div><p className="text-xs font-bold text-amber-900 leading-relaxed">{m.caution}</p></div>
      </div>

      {m.antagonist.filter(a => a !== id).length > 0 && (
        <>
          <h4 className="text-xs font-black text-neutral-500 mt-4 mb-2">길항근 (반대 작용) · 함께 키워야 균형이 맞아요</h4>
          <div className="flex flex-wrap gap-1.5">{m.antagonist.filter(a => a !== id).map(a => <MuscleTag key={a} id={a} role="ant" onOpen={onOpen} />)}</div>
        </>
      )}

      <h4 className="text-xs font-black text-neutral-500 mt-4 mb-1">이 근육이 주동근인 운동</h4>
      <div className="bg-white border border-neutral-100 rounded-2xl px-3 shadow-sm">{prim.length ? prim.map(e => <ExRow key={e.id} id={e.id} onGuide={onGuide} sub={e.target} />) : <div className="text-xs font-bold text-neutral-400 py-3">다른 운동에서 보조로 쓰여요</div>}</div>
    </div>
  );
};

// ---------------- 근육 지도 ----------------
const MapTab = ({ gender, onOpen }) => {
  const [side, setSide] = useState('front');
  const [hover, setHover] = useState(null);
  const groups = [...new Set(IDS.map(i => ATLAS[i].group))];
  return (
    <div>
      <div className="flex justify-center gap-1.5 mb-2">{[['front', '앞면'], ['back', '뒷면']].map(([s, l]) => <Chip key={s} on={side === s} onClick={() => setSide(s)}>{l}</Chip>)}</div>
      <div className="h-[380px] bg-gradient-to-b from-slate-50 to-slate-100 rounded-3xl border border-slate-200 p-2">
        <BodyFigure gender={gender} side={side} idle="#d9a49a" skin="#f1e4dc" fillOf={(ids) => (ids.includes(hover) ? '#e11d48' : '#c9776b')} onPart={(ids) => { setHover(ids[0]); onOpen(ids[0]); }} />
      </div>
      <p className="text-center text-[11px] font-bold text-slate-400 mt-1.5">근육을 누르면 기시·정지·작용·운동을 볼 수 있어요</p>
      {groups.map(g => (
        <div key={g} className="mt-3">
          <div className="text-[11px] font-black text-neutral-400 mb-1.5">{g}</div>
          <div className="flex flex-wrap gap-1.5">{IDS.filter(i => ATLAS[i].group === g).map(i => <MuscleTag key={i} id={i} onOpen={onOpen} />)}</div>
        </div>
      ))}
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

// ---------------- 퀴즈 ----------------
const shuffle = (a) => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
const newQ = (prev) => {
  let id; do { id = IDS[Math.floor(Math.random() * IDS.length)]; } while (id === prev);
  const kind = Math.random() < 0.6 ? 'name' : 'action';
  const wrong = shuffle(IDS.filter(x => x !== id && !(kind === 'action' && ATLAS[x].actions[0] === ATLAS[id].actions[0]))).slice(0, 3);
  return { id, kind, opts: shuffle([id, ...wrong]) };
};
const QuizTab = ({ gender }) => {
  const [q, setQ] = useState(() => newQ());
  const [pick, setPick] = useState(null);
  const [score, setScore] = useState({ ok: 0, all: 0, streak: 0 });
  const m = ATLAS[q.id];
  const answer = (o) => { if (pick) return; setPick(o); const ok = o === q.id; setScore(s => ({ ok: s.ok + (ok ? 1 : 0), all: s.all + 1, streak: ok ? s.streak + 1 : 0 })); };
  const label = (id) => q.kind === 'name' ? ATLAS[id].name.split(' (')[0] : MOVES[ATLAS[id].actions[0]].name;
  return (
    <div>
      <div className="flex justify-between text-[11px] font-black text-neutral-500 mb-2"><span>맞힌 문제 {score.ok}/{score.all}</span><span className="text-orange-500">연속 {score.streak}🔥</span></div>
      <div className="h-[300px] bg-gradient-to-b from-slate-50 to-slate-100 rounded-3xl border border-slate-200 p-2">
        <BodyFigure gender={gender} side={m.side} idle="#e2e5ea" fillOf={(ids) => (ids.includes(q.id) ? '#e11d48' : null)} />
      </div>
      <div className="text-sm font-black text-center mt-3">{q.kind === 'name' ? '빨간 근육의 이름은?' : '빨간 근육의 대표 작용은?'}</div>
      <div className="grid grid-cols-2 gap-2 mt-2">{q.opts.map(o => {
        const st = !pick ? 'bg-white border-neutral-200' : o === q.id ? 'bg-emerald-500 text-white border-emerald-500' : o === pick ? 'bg-rose-500 text-white border-rose-500' : 'bg-white border-neutral-200 opacity-50';
        return <button key={o} onClick={() => answer(o)} className={`py-3 px-2 rounded-xl border text-xs font-black active:scale-95 transition-all ${st}`}>{label(o)}</button>;
      })}</div>
      {pick && <div className="mt-3 bg-neutral-50 rounded-2xl p-3 text-xs font-bold text-neutral-700 leading-relaxed">
        <b>{m.name}</b> · {m.about} 주요 작용: {m.actions.map(k => MOVES[k].name).join(', ')}
        <button onClick={() => { setQ(newQ(q.id)); setPick(null); }} className="mt-2 w-full py-2.5 rounded-xl bg-[#4768ff] text-white font-black">다음 문제</button>
      </div>}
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

const AtlasSheet = ({ onClose, gender: g0, workouts, initialTab = 'map' }) => {
  const { setGuideExerciseId } = useApp() || {};
  const [tab, setTab] = useState(initialTab);
  const [muscle, setMuscle] = useState(null);
  const [gender, setGender] = useState(g0 === 'female' ? 'female' : 'male');
  const sets = useWeekSets(workouts);
  const open = (id) => { if (ATLAS[id]) setMuscle(id); };
  const guide = (id) => setGuideExerciseId?.(id);
  return createPortal(
    <div className="fixed inset-0 bg-black/70 z-[90] flex flex-col justify-end animate-fade-in" onClick={onClose}>
      <div className="bg-white text-neutral-900 w-full h-[94vh] rounded-t-[36px] flex flex-col overflow-hidden shadow-2xl animate-slide-up" onClick={e => e.stopPropagation()}>
        <div className="px-5 pt-5 pb-2 flex items-center gap-3">
          <div className="flex-1"><h2 className="text-xl font-black tracking-tight">근육 해부학</h2><p className="text-[11px] font-bold text-neutral-400">근육 21개 · 관절 움직임 32개 · 운동 분석</p></div>
          {tab !== 'pose' && <div className="flex bg-neutral-100 p-0.5 rounded-lg">{[['male', '남'], ['female', '여']].map(([k, l]) => <button key={k} onClick={() => setGender(k)} className={`px-2.5 py-1 rounded-md text-[11px] font-black ${gender === k ? 'bg-white shadow-sm' : 'text-neutral-400'}`}>{l}</button>)}</div>}
          <button onClick={onClose} aria-label="닫기" className="p-2 bg-neutral-100 rounded-full active:scale-90"><X className="w-5 h-5 text-neutral-500" /></button>
        </div>
        <div className="px-5 pb-2 flex gap-1.5 overflow-x-auto hide-scrollbar border-b border-neutral-100">
          {TABS.map(([k, l, Icon]) => (
            <button key={k} onClick={() => { setTab(k); setMuscle(null); }} className={`flex-shrink-0 flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-black transition-all ${tab === k && !muscle ? 'bg-neutral-900 text-white' : 'text-neutral-500 bg-neutral-50'}`}><Icon className="w-3.5 h-3.5" />{l}</button>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto px-5 pt-3 pb-10">
          {muscle ? <MuscleDetail id={muscle} gender={gender} onBack={() => setMuscle(null)} onOpen={open} onGuide={guide} weekSets={sets[muscle] || 0} />
            : tab === 'map' ? <MapTab gender={gender} onOpen={open} />
            : tab === 'move' ? <MoveTab gender={gender} onOpen={open} onGuide={guide} />
            : tab === 'ex' ? <ExTab gender={gender} onOpen={open} onGuide={guide} />
            : tab === 'pose' ? <PoseTab />
            : tab === 'heat' ? <HeatTab gender={gender} sets={sets} onOpen={open} />
            : <QuizTab gender={gender} />}
        </div>
      </div>
    </div>, document.body);
};

// 프로필 탭에 들어가는 입구
export const AnatomySection = ({ profile, workouts }) => {
  const [open, setOpen] = useState(null);
  const items = [['map', '근육 지도', '21개 근육 기시·정지·작용'], ['move', '움직임 분석', '관절 움직임별 주동·협응·길항근'], ['ex', '운동 분석', '운동마다 쓰는 근육과 관절'], ['pose', '포즈 해부도', '대회 포즈 속 근육'], ['heat', '내 훈련', '최근 7일 근육별 세트'], ['quiz', '근육 퀴즈', '이름·작용 맞히기']];
  return (
    <div className="mb-6">
      <h3 className="text-sm font-black text-neutral-900 mb-3 flex items-center gap-1.5"><Activity className="w-4 h-4 text-rose-500" /> 근육 해부학</h3>
      <div className="bg-white border border-neutral-100 rounded-2xl shadow-sm p-4">
        <button onClick={() => setOpen('map')} className="w-full flex items-center gap-3 text-left active:scale-[0.99] transition-transform">
          <div className="w-20 h-28 flex-shrink-0 rounded-xl overflow-hidden bg-gradient-to-b from-rose-50 to-slate-100 border border-slate-100">
            <img src={anatImg('bb_front_relax')} onError={(e) => { e.currentTarget.style.display = 'none'; }} alt="" className="w-full h-full object-contain" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-black">근육을 눌러서 배우는 해부학</div>
            <p className="text-[11px] font-bold text-neutral-500 leading-relaxed mt-0.5">근육의 시작점·끝점·작용, 운동할 때 어떤 근육이 어떤 역할을 하는지 그림으로 보여 줘요</p>
            <span className="inline-flex items-center text-[11px] font-black text-[#4768ff] mt-1">열기 <ChevronRight className="w-3.5 h-3.5" /></span>
          </div>
        </button>
        <div className="grid grid-cols-3 gap-1.5 mt-3">
          {items.map(([k, l, d]) => (
            <button key={k} onClick={() => setOpen(k)} className="text-left bg-neutral-50 border border-neutral-100 rounded-xl p-2 active:scale-95 transition-transform">
              <div className="text-[11px] font-black text-neutral-800">{l}</div>
              <div className="text-[9px] font-bold text-neutral-400 leading-tight mt-0.5">{d}</div>
            </button>
          ))}
        </div>
      </div>
      {open && <AtlasSheet initialTab={open} onClose={() => setOpen(null)} gender={profile?.gender} workouts={workouts} />}
    </div>
  );
};
