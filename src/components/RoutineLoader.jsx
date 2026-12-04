import React, { useMemo, useState } from 'react';
import { Check, History, Plus, X } from 'lucide-react';
import { SmartExerciseThumbnail } from './ExerciseVisuals.jsx';
import { EmptyArt } from './EmptyArt.jsx';
import { getExId, getExName, getExTarget } from '../data/catalog.js';
import { formatDate } from '../lib/dates.js';
import { useApp } from '../appContext.js';

// 이전 기록 불러오기: 날짜(요일)·며칠 전·부위·종목·세트·볼륨을 보고 고른 뒤, 그 날 루틴을 그대로 가져온다
const DOW = '일월화수목금토';
export const dayLabel = (date) => {
  const [y, m, d] = String(date).split('-').map(Number);
  const dow = new Date(y, m - 1, d).getDay();
  return { y, m, d, md: `${m}월 ${d}일`, dow: DOW[dow], dowIdx: dow, full: `${m}월 ${d}일 (${DOW[dow]})` };
};
const ago = (date) => {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const n = Math.round((t - new Date(y, m - 1, d)) / 86400000);
  if (n <= 0) return '오늘';
  if (n === 1) return '어제';
  if (n < 7) return `${n}일 전`;
  if (n < 35) return `${Math.floor(n / 7)}주 전`;
  return `${Math.max(1, Math.floor(n / 30))}달 전`;
};
const dowColor = (i) => (i === 0 ? 'text-rose-500' : i === 6 ? 'text-blue-500' : 'text-neutral-400');
const part = (ex) => String(getExTarget(ex) || '전신').split('(')[0];

export function RoutineLoader() {
  const {
    pastWorkoutDates, safeWorkouts, selectedPastDate, setSelectedPastDate, setIsRoutineLoaderOpen,
    loadSpecificWorkout, guardNewWorkout, setSession, setWorkoutDurationSec, setCurrentScreen, setVolume,
  } = useApp();
  const [filter, setFilter] = useState('전체');
  const close = () => setIsRoutineLoaderOpen(false);

  // 날짜마다 요약
  const days = useMemo(() => pastWorkoutDates.map(date => {
    const list = safeWorkouts[date] || [];
    let sets = 0, volume = 0;
    const items = list.map(ex => {
      const ss = ex.sets || [];
      sets += ss.length;
      let top = null;
      ss.forEach(s => {
        if (s.completed && s.reps) volume += setVolume ? setVolume(ex, s) : (Number(s.weight) || 0) * (Number(s.reps) || 0);
        const w = Number(s.weight) || 0;
        if (s.reps && (!top || w > top.w)) top = { w, r: s.reps };
      });
      return { id: getExId(ex), name: getExName(ex), target: getExTarget(ex), tool: ex.exercise?.tool, sets: ss.length, top };
    });
    return { date, label: dayLabel(date), parts: [...new Set(list.map(part))], items, sets, volume: Math.round(volume) };
  }), [pastWorkoutDates, safeWorkouts, setVolume]);

  // 자주 한 부위 순서로 거르기 칩
  const partChips = useMemo(() => {
    const n = {};
    days.forEach(d => d.parts.forEach(p => { n[p] = (n[p] || 0) + 1; }));
    return ['전체', ...Object.keys(n).sort((a, b) => n[b] - n[a])];
  }, [days]);
  const shown = filter === '전체' ? days : days.filter(d => d.parts.includes(filter));
  const picked = days.find(d => d.date === selectedPastDate);
  const today = formatDate(new Date());

  let lastMonth = '';
  return (
    <div className="fixed inset-0 bg-black/70 z-[70] flex justify-end flex-col animate-fade-in" onClick={close}>
      <div className="bg-white text-neutral-900 w-full h-[88vh] rounded-t-[36px] flex flex-col shadow-[0_-20px_50px_rgba(0,0,0,0.5)] animate-slide-up relative overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex justify-center pt-3 pb-1"><div className="w-12 h-1.5 bg-neutral-200 rounded-full" /></div>
        <div className="px-5 pb-3 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-black tracking-tight">이전 기록 불러오기</h2>
            <p className="text-[11px] font-bold text-neutral-500 mt-0.5">고른 날의 종목·무게·횟수를 그대로 가져와요. 세트 완료는 새로 체크해요.</p>
          </div>
          <button onClick={close} aria-label="닫기" className="p-2 -mr-1 rounded-full bg-neutral-100 active:scale-90"><X className="w-5 h-5 text-neutral-500" /></button>
        </div>

        {days.length > 0 && partChips.length > 2 && (
          <div className="flex gap-2 overflow-x-auto hide-scrollbar px-5 pb-3">
            {partChips.map(p => (
              <button key={p} onClick={() => setFilter(p)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-black whitespace-nowrap border transition-colors ${filter === p ? 'bg-neutral-900 text-white border-neutral-900' : 'bg-white text-neutral-500 border-neutral-200'}`}>{p}</button>
            ))}
          </div>
        )}

        {days.length > 0 ? (
          <div className="flex-1 overflow-y-auto px-4 pt-2 pb-4 bg-neutral-50 space-y-2.5 border-t border-neutral-100">
            {shown.length === 0 && <p className="text-center text-sm font-bold text-neutral-400 py-10">{filter} 운동을 한 날이 없어요</p>}
            {shown.map(d => {
              const month = `${d.label.y}년 ${d.label.m}월`;
              const head = month !== lastMonth ? (lastMonth = month) : null;
              const on = d.date === selectedPastDate;
              const names = d.items.map(i => i.name);
              return (
                <React.Fragment key={d.date}>
                  {head && <div className="text-[11px] font-black text-neutral-400 tracking-wider px-1 pt-2">{head}</div>}
                  <button onClick={() => setSelectedPastDate(on ? null : d.date)}
                    className={`w-full text-left rounded-[22px] border-2 transition-all active:scale-[0.99] ${on ? 'bg-white border-emerald-400 shadow-[0_8px_24px_rgba(16,185,129,0.18)]' : 'bg-white border-transparent shadow-sm'}`}>
                    <div className="flex items-center gap-3 p-3.5">
                      {/* 날짜 칸: 일 · 요일 */}
                      <div className={`w-12 h-14 flex-shrink-0 rounded-2xl flex flex-col items-center justify-center ${on ? 'bg-emerald-500 text-white' : 'bg-neutral-100 text-neutral-800'}`}>
                        <span className="text-lg font-black leading-none tabular-nums">{d.label.d}</span>
                        <span className={`text-[11px] font-black mt-1 ${on ? 'text-white/90' : dowColor(d.label.dowIdx)}`}>{d.label.dow}요일</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-black text-[15px]">{d.label.full}</span>
                          <span className="text-[11px] font-bold text-neutral-400">{d.date === today ? '오늘' : ago(d.date)}</span>
                        </div>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {d.parts.slice(0, 4).map(p => <span key={p} className="text-[10px] font-black text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md">{p}</span>)}
                        </div>
                        <div className="text-[11px] font-bold text-neutral-500 mt-1 truncate">{names.slice(0, 2).join(', ')}{names.length > 2 ? ` 외 ${names.length - 2}개` : ''}</div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <div className="text-[13px] font-black text-neutral-800">{d.items.length}종목</div>
                        <div className="text-[11px] font-bold text-neutral-400">{d.sets}세트</div>
                        {d.volume > 0 && <div className="text-[10px] font-bold text-neutral-400 tabular-nums">{d.volume.toLocaleString()}kg</div>}
                      </div>
                      <span className={`w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center border-2 ${on ? 'bg-emerald-500 border-emerald-500' : 'border-neutral-200'}`}>{on && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}</span>
                    </div>
                    {on && (
                      // 고른 날: 가져올 종목을 미리 보여 준다
                      <div className="px-3.5 pb-3.5 space-y-1.5 animate-fade-in">
                        {d.items.map((it, i) => (
                          <div key={i} className="flex items-center gap-2.5 bg-neutral-50 rounded-xl p-2">
                            <SmartExerciseThumbnail exerciseId={it.id} target={String(it.target)} tool={String(it.tool || '바벨')} size="w-9 h-9" showShadow={false} />
                            <span className="flex-1 min-w-0 text-[13px] font-black text-neutral-800 truncate">{it.name}</span>
                            <span className="text-[11px] font-bold text-neutral-500 flex-shrink-0">{it.sets}세트{it.top ? ` · ${it.top.w ? `${it.top.w}kg×` : ''}${it.top.r}회` : ''}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-10 bg-neutral-50 text-center">
            <EmptyArt src="/ui/empty-routine.webp" icon={History} />
            <p className="font-black text-neutral-700">아직 저장한 운동 기록이 없어요</p>
            <p className="text-xs font-bold text-neutral-400 mt-1">운동을 한 번 저장하면 여기서 그대로 다시 불러올 수 있어요.</p>
          </div>
        )}

        <div className="px-5 pt-3 pb-6 bg-white border-t border-neutral-100 flex gap-2">
          <button onClick={() => { close(); guardNewWorkout(() => { setSession([]); setWorkoutDurationSec(0); setCurrentScreen('workout'); }); }}
            className="px-4 bg-neutral-100 text-neutral-600 font-black py-4 rounded-2xl text-sm active:scale-95 flex items-center gap-1"><Plus className="w-4 h-4 stroke-[3]" /> 빈 운동</button>
          <button disabled={!picked} onClick={() => { if (picked) { loadSpecificWorkout(picked.date); close(); } }}
            className={`flex-1 font-black py-4 rounded-2xl transition-all text-[15px] active:scale-95 ${picked ? 'bg-emerald-500 text-white shadow-[0_10px_25px_rgba(16,185,129,0.3)]' : 'bg-neutral-100 text-neutral-400'}`}>
            {picked ? `${picked.label.full} 루틴 불러오기` : '불러올 날을 골라 주세요'}
          </button>
        </div>
      </div>
    </div>
  );
}
