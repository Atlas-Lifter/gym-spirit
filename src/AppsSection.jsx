// 프로필 탭의 '앱' 모음: 포징 스튜디오 · 해부학 아틀라스를 앱 아이콘처럼 열고, 자주 쓰는 기능은 바로가기로
import React, { Suspense, lazy, useState } from 'react';
import { Trophy, Activity, ScanLine, Camera, Timer, Brain, Layers, ChevronRight, LayoutGrid } from 'lucide-react';
// 앱 본체는 열 때만 불러온다
const StudioApp = lazy(() => import('./PosingStudio.jsx').then(m => ({ default: m.StudioApp })));
const AtlasApp = lazy(() => import('./AnatomyAtlas.jsx').then(m => ({ default: m.AtlasApp })));
import { DIVISIONS } from './posingData.js';
import { MUSCLES } from './data/atlasMuscles.js';

const GOLD = '#f5b70a';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch { return {}; } };
const entryOf = (id) => {
  const d = DIVISIONS.find(x => x.poses.some(p => p.id === id));
  return d ? { entry: d.poses.find(p => p.id === id), divId: d.id } : {};
};

export const AppsSection = ({ profile, workouts }) => {
  const [app, setApp] = useState(null); // { kind: 'studio'|'atlas', initial }
  const female = profile?.gender === 'female';
  const rec = read('gs_posing_v1'); const atlas = read('gs_atlas_v1');
  const bests = Object.values(rec.best || {});
  const top = bests.length ? Math.max(...bests) : null;
  const seen = (atlas.seen || []).length;
  const div = DIVISIONS.find(d => d.gender === (female ? 'female' : 'male'));
  const fdb = entryOf(female ? 'wp_fdb' : 'bb_fdb');
  const studio = (initial) => setApp({ kind: 'studio', initial: { divId: div?.id, ...initial } });
  const atlasOpen = (initial) => setApp({ kind: 'atlas', initial });

  const quick = [
    [ScanLine, '3D 포즈', GOLD, () => studio({ tab: 'poses', ...fdb, mode: '3d' })],
    [Camera, '카메라 연습', GOLD, () => studio({ tab: 'practice' })],
    [Timer, '무대 루틴', GOLD, () => studio({ tab: 'stage' })],
    [ScanLine, '3D 근육', '#e11d48', () => atlasOpen({ tab: 'muscles', muscle: 'delt_lat', view: '3d' })],
    [Brain, '근육 퀴즈', '#e11d48', () => atlasOpen({ tab: 'learn', sub: 'quiz' })],
    [Layers, '플래시카드', '#e11d48', () => atlasOpen({ tab: 'learn', sub: 'cards' })],
  ];

  return (
    <div className="mb-6">
      <h3 className="text-sm font-black text-neutral-900 mb-3 flex items-center gap-1.5"><LayoutGrid className="w-4 h-4 text-neutral-700" /> 앱</h3>
      <div className="grid grid-cols-2 gap-3">
        {/* 포징 스튜디오 */}
        <button onClick={() => studio({ tab: 'poses' })} className="relative h-56 rounded-3xl overflow-hidden text-left bg-neutral-950 shadow-sm active:scale-[0.98] transition-transform">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_25%,rgba(245,183,10,.28),transparent_60%)]" />
          <img src={`/posing/${female ? 'wp_fdb' : 'bb_fdb'}-s.webp`} alt="" className="absolute right-[-52px] sm:right-6 bottom-0 h-[74%] sm:h-[94%] object-contain pointer-events-none" />
          <div className="absolute inset-y-0 left-0 w-full sm:w-72 bg-gradient-to-r from-neutral-950 via-neutral-950/75 to-transparent" />
          <div className="relative p-3.5 h-full flex flex-col">
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-lg" style={{ background: `linear-gradient(135deg, ${GOLD}, #b45309)` }}><Trophy className="w-5 h-5 text-neutral-950" /></div>
            <div className="text-[9px] font-black tracking-widest mt-2.5" style={{ color: GOLD }}>POSING STUDIO</div>
            <div className="text-[15px] font-black text-white leading-tight">포징<br />스튜디오</div>
            <div className="text-[10px] font-bold text-neutral-400 mt-1 leading-snug">규정포즈 30<br />각도·3D<br />카메라</div>
            <span className="mt-auto self-start text-[10px] font-black px-2 py-1 rounded-lg bg-white/10 text-white backdrop-blur">{top != null ? `최고 ${top}점` : '열기'} <ChevronRight className="inline w-3 h-3 -mt-0.5" /></span>
          </div>
        </button>
        {/* 해부학 아틀라스 */}
        <button onClick={() => atlasOpen({ tab: 'home' })} className="relative h-56 rounded-3xl overflow-hidden text-left bg-white border border-neutral-100 shadow-sm active:scale-[0.98] transition-transform">
          <div className="absolute inset-0 bg-gradient-to-b from-rose-50 via-white to-stone-50" />
          <img src={female ? '/atlas/f/delt_lat.webp' : '/atlas/delt_lat.webp'} onError={(e) => { e.currentTarget.src = '/atlas/delt_lat.webp'; }} alt="" className="absolute right-[-64px] sm:right-4 bottom-0 h-[76%] sm:h-[96%] object-contain pointer-events-none" />
          <div className="absolute inset-y-0 left-0 w-full sm:w-72 bg-gradient-to-r from-white via-white/80 to-transparent" />
          <div className="relative p-3.5 h-full flex flex-col">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-rose-500 to-red-700 flex items-center justify-center shadow-lg shadow-rose-200"><Activity className="w-5 h-5 text-white" /></div>
            <div className="text-[9px] font-black tracking-widest text-rose-500 mt-2.5">ANATOMY ATLAS</div>
            <div className="text-[15px] font-black text-neutral-900 leading-tight">해부학<br />아틀라스</div>
            <div className="text-[10px] font-bold text-neutral-500 mt-1 leading-snug">근육 {MUSCLES.length}<br />남·여·3D<br />퀴즈</div>
            <span className="mt-auto self-start text-[10px] font-black px-2 py-1 rounded-lg bg-neutral-900 text-white">{seen ? `${seen}/${MUSCLES.length} 학습` : '열기'} <ChevronRight className="inline w-3 h-3 -mt-0.5" /></span>
          </div>
        </button>
      </div>
      {/* 바로가기 */}
      <div className="flex gap-2 overflow-x-auto hide-scrollbar mt-3 -mx-1 px-1 pb-1">
        {quick.map(([Icon, l, c, fn]) => (
          <button key={l} onClick={fn} className="flex-shrink-0 flex items-center gap-1.5 bg-white border border-neutral-100 rounded-full pl-2 pr-3 py-1.5 shadow-sm active:scale-95 transition-transform">
            <span className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: `${c}1f` }}><Icon className="w-3.5 h-3.5" style={{ color: c === GOLD ? '#b45309' : c }} /></span>
            <span className="text-[11px] font-black text-neutral-800">{l}</span>
          </button>
        ))}
      </div>
      <Suspense fallback={<div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/30 backdrop-blur-sm"><div className="w-10 h-10 rounded-full border-4 border-white/30 border-t-white animate-spin" /></div>}>
      {app?.kind === 'studio' && <StudioApp initial={app.initial} profile={profile} onClose={() => setApp(null)} />}
      {app?.kind === 'atlas' && <AtlasApp initial={app.initial} gender={profile?.gender} workouts={workouts} onClose={() => setApp(null)} />}
      </Suspense>
    </div>
  );
};
