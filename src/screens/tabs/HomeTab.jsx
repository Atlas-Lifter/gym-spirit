import React from 'react';
import { NoticeBanner } from '../../NoticeBanner.jsx';
import { CheckCircle2, ChevronRight, Dumbbell, History, MoreVertical, Plus, Sparkles } from 'lucide-react';
import { EmptyArt } from '../../components/EmptyArt.jsx';
import { dayLabel } from '../../lib/dates.js';
import { WEEKLY_GOAL_MIN, cardioStats } from '../../data/cardio.js';
import { getExName, getExTarget } from '../../data/catalog.js';
import { formatDate } from '../../lib/dates.js';
import { InstallBanner } from '../../pwa.jsx';
import { useApp } from '../../appContext.js';

// 홈(운동) 탭: 주간 날짜, 식단·회복도 바로가기, 내 루틴
export function HomeTab() {
  const {
    currentUser,
    currentDate,
    guardNewWorkout,
    pastWorkoutDates,
    safeWorkouts,
    setActiveTab,
    setCurrentDate,
    setCurrentScreen,
    setIsInstallOpen,
    setIsRoutineLoaderOpen,
    setSelectedDayDetailModal,
    setSelectedPastDate,
    setSession,
    setWorkoutDurationSec,
    appNotice,
    memberStatus,
  } = useApp();
  return (
    <div className="flex flex-col h-full animate-fade-in">
      <div className="flex-1 bg-neutral-50 text-neutral-900 p-5 pb-32 min-h-[60vh]">
        <NoticeBanner notice={appNotice} />
        {memberStatus?.suspended && (
          <div className="rounded-2xl px-4 py-3 mb-4 bg-rose-50 border border-rose-200 shadow-sm">
            <div className="text-[10px] font-black text-rose-600">🚫 이용 정지 안내</div>
            <div className="text-sm font-bold text-rose-950 break-words">운영자가 계정 이용을 정지했어요. 운동·식단 기록은 그대로 쓸 수 있지만 랭킹·길드 글·응원·친구 요청은 쉬어요.{memberStatus.reason ? ` (사유: ${memberStatus.reason})` : ''}</div>
          </div>
        )}
      <InstallBanner onOpen={() => setIsInstallOpen(true)} />
        <div className="flex gap-3 mb-8 mt-2">
          <div onClick={() => setCurrentScreen('diet')} className="flex-1 bg-white p-4 rounded-[24px] border border-neutral-100 flex items-center gap-3 shadow-sm hover:shadow-md hover:border-emerald-200 transition-all cursor-pointer active:scale-95 group">
            <img src="/badges/home-diet.webp" alt="" aria-hidden="true" draggable={false} className="w-11 h-11 object-contain flex-shrink-0 group-hover:scale-110 transition-all select-none" />
            <div><div className="font-black text-sm text-neutral-900">식단 플래너</div><div className="text-[11px] font-bold text-neutral-400 mt-0.5">매크로 계산</div></div>
          </div>
          <div onClick={() => setActiveTab('analysis')} className="flex-1 bg-white p-4 rounded-[24px] border border-neutral-100 flex items-center gap-3 shadow-sm hover:shadow-md hover:border-blue-300 transition-all cursor-pointer active:scale-95 group">
            <img src="/badges/home-recovery.webp" alt="" aria-hidden="true" draggable={false} className="w-11 h-11 object-contain flex-shrink-0 group-hover:scale-110 transition-all select-none" />
            <div><div className="font-black text-sm text-neutral-900">근육 회복도</div><div className="text-[11px] font-bold text-neutral-400 mt-0.5">부위별 상태</div></div>
          </div>
        </div>

        {/* 유산소 기록 바로가기: 근력 루틴과 따로 기록 */}
        {(() => {
          const cardio = currentUser?.cardio || {};
          const weight = parseFloat(currentUser?.bodyStats?.weight) || 70;
          const dayMin = (key) => (cardio[key] || []).reduce((s, e) => s + (Number(e.min) || 0), 0);
          const todayList = cardio[currentDate] || [];
          const todayKcal = todayList.reduce((s, e) => s + cardioStats(e, weight).kcal, 0);
          const [y, m, d] = currentDate.split('-').map(Number);
          const mon = new Date(y, m - 1, d); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
          const weekMin = Array.from({ length: 7 }, (_, i) => { const x = new Date(mon); x.setDate(mon.getDate() + i); return dayMin(formatDate(x)); }).reduce((a, b) => a + b, 0);
          return (
            <button onClick={() => setCurrentScreen('cardio')} className="w-full -mt-5 mb-8 bg-white p-4 rounded-[24px] border border-neutral-100 flex items-center gap-3 shadow-sm hover:shadow-md hover:border-orange-200 transition-all active:scale-[0.98] text-left">
              <img src="/badges/home-cardio.webp" alt="" aria-hidden="true" draggable={false} className="w-11 h-11 object-contain flex-shrink-0 select-none" />
              <div className="flex-1 min-w-0">
                <div className="font-black text-sm text-neutral-900">유산소 기록</div>
                <div className="text-[11px] font-bold text-neutral-400 mt-0.5 truncate">{todayList.length ? `오늘 ${dayMin(currentDate)}분 · ${todayKcal}kcal` : '러닝머신·천국의 계단·사이클 따로 기록'}</div>
              </div>
              <div className="text-right flex-shrink-0">
                <div className="text-[10px] font-black text-neutral-400">이번 주</div>
                <div className="text-sm font-black text-orange-500 tabular-nums">{weekMin}<span className="text-[10px] text-neutral-400">/{WEEKLY_GOAL_MIN}분</span></div>
              </div>
              <ChevronRight className="w-4 h-4 text-neutral-300 flex-shrink-0" />
            </button>
          );
        })()}

        <div className="flex justify-between items-end mb-5">
          <h2 className="text-2xl font-black text-neutral-900 tracking-tight">내 루틴</h2>
          <button onClick={() => guardNewWorkout(() => { setSession([]); setWorkoutDurationSec(0); setCurrentDate(formatDate(new Date())); setCurrentScreen('workout'); })} className="text-sm font-bold text-neutral-500 hover:text-neutral-900 transition-colors flex items-center gap-1 active:scale-95"><Plus className="w-4 h-4 stroke-[3]"/> 새 루틴</button>
        </div>

        <div className="space-y-4">
          {(() => {
            const todayWorkout = safeWorkouts[currentDate] || [];
            const otherPastDates = pastWorkoutDates.filter(d => d !== currentDate).slice(0, 3);
            const isToday = currentDate === formatDate(new Date());
            // 예전 루틴 불러오기 · 추천 프로그램 (화면을 가리던 떠 있는 버튼 대신 루틴 칸 안에)
            const moreStarts = (
              <div className="grid grid-cols-2 gap-2 w-full">
                <button onClick={() => setIsRoutineLoaderOpen(true)} className="flex items-center justify-center gap-1.5 py-3 rounded-2xl bg-neutral-100 text-neutral-700 font-black text-sm active:scale-95 transition-transform"><History className="w-4 h-4" /> 이전 기록 불러오기</button>
                <button onClick={() => setActiveTab('program')} className="flex items-center justify-center gap-1.5 py-3 rounded-2xl bg-blue-50 text-blue-700 font-black text-sm active:scale-95 transition-transform"><Sparkles className="w-4 h-4" /> 추천 프로그램</button>
              </div>
            );
            return (
              <>
                {todayWorkout.length > 0 ? (
                  <div onClick={() => setSelectedDayDetailModal(currentDate)} className="bg-white border-2 border-emerald-400 p-5 rounded-[28px] shadow-md relative hover:shadow-lg hover:border-emerald-500 transition-all cursor-pointer group mt-2">
                    <div className="absolute -top-3 left-5 bg-emerald-500 text-white text-[10px] font-black px-3 py-1 rounded-full shadow-sm flex items-center gap-1"><CheckCircle2 className="w-3 h-3"/> 오운완 완료</div>
                    <div className="flex justify-between items-start mb-2 mt-2">
                      <h3 className="font-black text-xl text-neutral-900 group-hover:text-emerald-600 transition-colors">{currentDate === formatDate(new Date()) ? '오늘의 훈련' : `${dayLabel(currentDate).full} 훈련`}</h3>
                      <div className="relative"><button onClick={(e) => { e.stopPropagation(); setSelectedPastDate(currentDate); setIsRoutineLoaderOpen(true); }} className="text-neutral-400 p-1.5 hover:bg-neutral-100 rounded-full transition-colors active:scale-90"><MoreVertical className="w-5 h-5"/></button></div>
                    </div>
                    <p className="text-sm text-neutral-500 mb-4 font-bold">{[...new Set(todayWorkout.map(ex => getExTarget(ex).split('(')[0]))].join(', ') || '전신'}</p>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-neutral-500 bg-neutral-50 px-2 py-1 rounded-md border border-neutral-100">{todayWorkout.length}개 종목</span>
                      <span className="text-xs font-bold text-neutral-400">{todayWorkout[0] ? getExName(todayWorkout[0]) : ''} {todayWorkout.length > 1 ? '외' : ''}</span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-white border border-neutral-100 px-5 pt-6 pb-5 rounded-[28px] text-center shadow-sm mt-2 flex flex-col items-center">
                    <EmptyArt src="/ui/empty-routine.webp" icon={Dumbbell} />
                    <p className="text-base font-black text-neutral-800 mb-1">{isToday ? '오늘 운동을 시작해 볼까요?' : '이 날짜엔 기록한 운동이 없어요'}</p>
                    <p className="text-xs font-bold text-neutral-500 mb-5 leading-relaxed">빈 운동으로 바로 시작하거나,<br />예전 루틴·추천 프로그램을 불러올 수 있어요.</p>
                    <button onClick={() => guardNewWorkout(() => { setSession([]); setWorkoutDurationSec(0); setCurrentScreen('workout'); })} className="w-full mb-2 bg-emerald-500 text-white font-black py-3.5 rounded-2xl shadow-[0_5px_15px_rgba(16,185,129,0.3)] hover:bg-emerald-600 active:scale-95 transition-all flex items-center justify-center gap-1.5"><Plus className="w-4 h-4 stroke-[3]" /> 빈 운동 시작하기</button>
                    {moreStarts}
                  </div>
                )}
                {todayWorkout.length > 0 && moreStarts}

                {otherPastDates.length > 0 && (
                  <div className="pt-6 border-t border-neutral-100 mt-6">
                    <h3 className="text-sm font-black text-neutral-400 mb-4 ml-1">최근 기록된 다른 훈련</h3>
                    <div className="space-y-3">
                      {otherPastDates.map((date, idx) => {
                        const sessionData = safeWorkouts[date] || [];
                        const firstExName = sessionData[0] ? getExName(sessionData[0]) : '';
                        const targets = [...new Set(sessionData.map(ex => getExTarget(ex).split('(')[0]))].join(', ') || '전신';
                        const [yy, mm, dd] = date.split('-').map(Number);
                        const dow = new Date(yy, mm - 1, dd).getDay();
                        return (
                          <div key={`hist-${idx}`} onClick={() => setSelectedDayDetailModal(date)} className="bg-white border border-neutral-100 p-4 rounded-[24px] shadow-sm relative hover:shadow-md hover:border-emerald-400 transition-all cursor-pointer group">
                            <div className="flex justify-between items-start mb-1.5">
                              <h3 className="font-black text-lg text-neutral-900 group-hover:text-emerald-600 transition-colors">{dayLabel(date).md} <span className={`text-sm font-black ${dow === 0 ? 'text-rose-400' : dow === 6 ? 'text-blue-400' : 'text-neutral-400'}`}>({'일월화수목금토'[dow]})</span></h3>
                              <div className="relative"><button onClick={(e) => { e.stopPropagation(); setSelectedPastDate(date); setIsRoutineLoaderOpen(true); }} className="text-neutral-400 p-1.5 hover:bg-neutral-100 rounded-full transition-colors active:scale-90"><MoreVertical className="w-5 h-5"/></button></div>
                            </div>
                            <p className="text-xs text-neutral-500 mb-3 font-bold">{targets}</p>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-bold text-neutral-500 bg-neutral-50 px-2 py-1 rounded-md border border-neutral-100">{sessionData.length}개 종목</span>
                              <span className="text-[11px] font-bold text-neutral-400">{firstExName} {sessionData.length > 1 ? '외' : ''}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      </div>

    </div>
  );
}
