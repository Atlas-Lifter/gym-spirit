import React, { useMemo, useRef, useState } from 'react';
import { Check, Dices, RotateCcw, X } from 'lucide-react';
import { FullBodyAvatar } from '../realAvatar.jsx';
import { AVATAR_SKIN_TONES } from '../avatarOptions.js';
import { EXPRESSIONS, STUDIO_TABS, visibleOptions } from '../avatarCatalog.js';
import { avatarHas, BODY_TUNE } from '../photoAvatar.jsx';

// 아바타 꾸미기: 위에는 내 아바타가 고정, 아래에서 탭을 골라 그림 칸으로 바꾼다
// · 칸마다 '그걸 입은 내 아바타'의 그 부분을 보여 준다 (머리·상체·하체·발·전신)
// · 바꾸는 즉시 저장되고, 되돌리기(한 단계)·랜덤·취소(처음 모습으로)를 할 수 있다
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];

const Swatches = ({ colors, value, onPick, label = '색상' }) => (
  <div className="mt-3">
    <div className="text-[10px] font-black text-neutral-500 mb-1.5 tracking-widest">{label}</div>
    <div className="flex gap-2.5 overflow-x-auto hide-scrollbar py-1 px-0.5">
      {colors.map(c => (
        <button key={c} onClick={() => onPick(c)} aria-label={`색 ${c}`} style={{ backgroundColor: c }}
          className={`w-9 h-9 flex-shrink-0 rounded-full border-2 transition-transform active:scale-90 ${value === c ? 'border-white scale-110 ring-2 ring-emerald-400/70' : 'border-white/10'}`} />
      ))}
    </div>
  </div>
);

// 체형 조절 한 줄: 가운데가 기본, 왼쪽은 작게 · 오른쪽은 크게
const TuneSlider = ({ label, value, onStart, onChange }) => {
  const v = Math.round((value || 0) * 100);
  return (
    <div className="flex items-center gap-3">
      <span className="w-16 flex-shrink-0 text-[11px] font-black text-neutral-300">{label}</span>
      <div className="relative flex-1 h-8 flex items-center">
        <div className="absolute inset-x-0 h-1.5 rounded-full bg-white/10" />
        <div className="absolute left-1/2 w-0.5 h-3 bg-white/25 -translate-x-1/2" />
        <div className="absolute h-1.5 rounded-full bg-emerald-400"
          style={{ left: v < 0 ? `${50 + v / 2}%` : '50%', width: `${Math.abs(v) / 2}%` }} />
        <input type="range" min={-100} max={100} step={5} value={v} aria-label={label}
          onPointerDown={onStart} onKeyDown={onStart}
          onChange={e => onChange(Number(e.target.value) / 100)}
          className="gs-tune absolute inset-0 w-full opacity-100 appearance-none bg-transparent cursor-pointer" />
      </div>
      <button onClick={() => { onStart(); onChange(0); }} disabled={!v}
        className={`w-10 flex-shrink-0 text-right text-[11px] font-black tabular-nums ${v ? 'text-emerald-300' : 'text-neutral-600'}`}>
        {v > 0 ? `+${v}` : v}
      </button>
    </div>
  );
};
const TUNE_CSS = `
.gs-tune::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:22px;border-radius:9999px;background:#fff;border:3px solid #34d399;box-shadow:0 1px 4px rgba(0,0,0,.5)}
.gs-tune::-moz-range-thumb{width:18px;height:18px;border-radius:9999px;background:#fff;border:3px solid #34d399}
.gs-tune::-webkit-slider-runnable-track{background:transparent}.gs-tune::-moz-range-track{background:transparent}`;

const Tile = ({ selected, label, onClick, children }) => (
  <button onClick={onClick} className="flex flex-col items-center gap-1 active:scale-95 transition-transform">
    <div className={`relative w-full aspect-square rounded-2xl overflow-hidden border-2 transition-colors ${selected ? 'border-emerald-400 bg-emerald-400/10' : 'border-white/5 bg-white/[0.04]'}`}>
      {children}
      {selected && <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-emerald-400 flex items-center justify-center"><Check className="w-3 h-3 text-black stroke-[3]" /></span>}
    </div>
    <span className={`text-[10px] font-black leading-tight text-center ${selected ? 'text-emerald-300' : 'text-neutral-400'}`}>{label}</span>
  </button>
);

export const AvatarStudio = ({ profile = {}, bodyStats, pose, onChange, onClose, onSaved }) => {
  const [tab, setTab] = useState('base');
  const start = useRef(profile); // 처음 모습 (취소하면 돌아감)
  const [history, setHistory] = useState([]);
  const gender = profile.gender === 'female' ? 'female' : 'male';

  // 바꾸기: 이전 값을 기억해 두고 바로 반영
  const change = (updates) => {
    const prev = Object.fromEntries(Object.keys(updates).map(k => [k, profile[k]]));
    setHistory(h => [...h.slice(-30), prev]);
    onChange(updates);
  };
  // 체형 조절: 끌기 시작할 때 한 번만 되돌리기에 남기고, 끄는 동안은 바로 반영
  const tune = profile.bodyTune || {};
  const tuneStart = () => setHistory(h => [...h.slice(-30), { bodyTune: profile.bodyTune }]);
  const tuneSet = (k, v) => onChange({ bodyTune: { ...tune, [k]: v } });
  const undo = () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory(h => h.slice(0, -1));
    onChange(prev);
  };
  const cancel = () => {
    const keys = new Set([...Object.keys(start.current), ...Object.keys(profile)]);
    onChange(Object.fromEntries([...keys].map(k => [k, start.current[k]])));
    onClose();
  };
  const random = () => {
    const up = {};
    // 같은 항목을 여러 묶음으로 나눠 보여 주는 곳(바지·수영복)은 합쳐서 하나를 고른다
    const byField = {};
    STUDIO_TABS.forEach(t => (t.groups || []).forEach(g => {
      if (g.only && g.only !== gender) return;
      const f = (byField[g.field] ||= { g, opts: [] });
      f.opts.push(...visibleOptions(g, gender));
    }));
    Object.values(byField).forEach(({ g, opts }) => {
      if (!opts.length) return;
      // 타투·오라·장비는 절반쯤 '없음'
      up[g.field] = g.def === 'none' && Math.random() < 0.5 ? 'none' : pick(opts).value;
      up[g.colorField] = pick(g.colors);
    });
    up.faceExpression = pick(EXPRESSIONS.filter(x => avatarHas(gender, 'faceExpression', x.value))).value;
    change(up);
  };

  const current = STUDIO_TABS.find(t => t.key === tab);
  // 칸 미리보기용 프로필 (그 칸을 골랐다고 치고)
  const withOpt = useMemo(() => (field, value) => ({ ...profile, [field]: value }), [profile]);

  return (
    <div className="fixed inset-0 z-[90] bg-[#0a0c0f] flex flex-col animate-fade-in" onClick={e => e.stopPropagation()}>
      {/* 머리줄 */}
      <div className="flex items-center justify-between px-4 pt-4 pb-2 max-w-md w-full mx-auto">
        <button onClick={cancel} className="flex items-center gap-1 text-sm font-black text-neutral-400 px-2 py-1.5 rounded-xl active:scale-95"><X className="w-4 h-4" /> 취소</button>
        <h2 className="text-base font-black text-white">아바타 꾸미기</h2>
        <button onClick={() => { onSaved(); onClose(); }} className="text-sm font-black text-black bg-emerald-400 px-4 py-1.5 rounded-xl active:scale-95">저장</button>
      </div>

      {/* 미리보기 (고정) */}
      <div className="relative flex-none h-[38vh] min-h-[250px] max-w-md w-full mx-auto">
        <div className="absolute inset-x-8 bottom-3 h-10 rounded-[50%] bg-emerald-400/15 blur-xl" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,rgba(52,211,153,0.10),transparent_65%)]" />
        <div className="relative h-full flex items-end justify-center pb-2">
          <FullBodyAvatar profile={profile} bodyStats={bodyStats} size="h-full w-full" pose={pose} />
        </div>
        <div className="absolute left-4 bottom-3 flex gap-2">
          <button onClick={undo} disabled={!history.length} aria-label="되돌리기" className="w-10 h-10 rounded-full bg-white/10 backdrop-blur text-white flex items-center justify-center disabled:opacity-30 active:scale-90"><RotateCcw className="w-4 h-4" /></button>
          <button onClick={random} aria-label="랜덤" className="w-10 h-10 rounded-full bg-white/10 backdrop-blur text-white flex items-center justify-center active:scale-90"><Dices className="w-4 h-4" /></button>
        </div>
      </div>

      {/* 탭 */}
      <div className="flex-none max-w-md w-full mx-auto px-3">
        <div className="flex gap-1.5 overflow-x-auto hide-scrollbar py-2">
          {STUDIO_TABS.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`flex-shrink-0 flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-black transition-colors ${tab === t.key ? 'bg-white text-black' : 'bg-white/[0.06] text-neutral-400'}`}>
              <span className="text-sm leading-none">{t.icon}</span>{t.label}
            </button>
          ))}
        </div>
      </div>

      {/* 고르기 */}
      <div className="flex-1 overflow-y-auto hide-scrollbar max-w-md w-full mx-auto px-4 pb-10 bg-[#0e1115] rounded-t-[28px] border-t border-white/5">
        {tab === 'base' ? (
          <div className="pt-4 space-y-5">
            <div>
              <div className="text-[11px] font-black text-neutral-300 mb-2">성별</div>
              <div className="grid grid-cols-4 gap-2">
                {[['male', '남자'], ['female', '여자']].map(([g, label]) => (
                  <Tile key={g} selected={gender === g} label={label} onClick={() => change({ gender: g })}>
                    <FullBodyAvatar profile={{ ...profile, gender: g }} bodyStats={bodyStats} size="w-full h-full" crop />
                  </Tile>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-black text-neutral-300 mb-2">표정</div>
              <div className="grid grid-cols-4 gap-2">
                {EXPRESSIONS.filter(x => avatarHas(gender, 'faceExpression', x.value)).map(x => (
                  <Tile key={x.value} selected={(profile.faceExpression || 'normal') === x.value} label={x.label} onClick={() => change({ faceExpression: x.value })}>
                    <FullBodyAvatar profile={withOpt('faceExpression', x.value)} bodyStats={bodyStats} size="w-full h-full" crop />
                  </Tile>
                ))}
              </div>
            </div>
            <Swatches label="피부 톤" colors={AVATAR_SKIN_TONES} value={profile.skinColor || AVATAR_SKIN_TONES[1]} onPick={c => change({ skinColor: c })} />
            <div>
              <style>{TUNE_CSS}</style>
              <div className="flex items-center justify-between mb-1">
                <div className="text-[11px] font-black text-neutral-300">{gender === 'female' ? '몸매 조절' : '근육 조절'}</div>
                {BODY_TUNE[gender].some(([k]) => tune[k]) && (
                  <button onClick={() => change({ bodyTune: {} })} className="text-[10px] font-black text-neutral-400 px-2 py-1 rounded-lg bg-white/5 active:scale-95">모두 기본으로</button>
                )}
              </div>
              <div className="space-y-0.5">
                {BODY_TUNE[gender].map(([k, label]) => (
                  <TuneSlider key={k} label={label} value={tune[k]} onStart={tuneStart} onChange={v => tuneSet(k, v)} />
                ))}
              </div>
              <p className="mt-2 text-[10px] font-bold text-neutral-500 leading-relaxed">기본 체형은 몸무게·골격근·체지방 기록에 맞춰 자동으로 바뀌고, 여기서 부위별로 더 다듬을 수 있어요.</p>
            </div>
          </div>
        ) : (
          <div className="pt-4 space-y-6">
            {current.groups.filter(g => !g.only || g.only === gender).map(g => {
              const val = profile[g.field] || g.def;
              const opts = visibleOptions(g, gender);
              return (
                <div key={g.title || g.field}>
                  {g.title && <div className="text-[11px] font-black text-neutral-300 mb-2">{g.title}</div>}
                  <div className="grid grid-cols-4 gap-2">
                    {opts.map(opt => (
                      <Tile key={opt.value} selected={val === opt.value} label={opt.label} onClick={() => change({ [g.field]: opt.value })}>
                        <FullBodyAvatar profile={withOpt(g.field, opt.value)} bodyStats={bodyStats} size="w-full h-full" crop={g.thumb === 'head' ? true : g.thumb} />
                      </Tile>
                    ))}
                  </div>
                  {!g.noColor && val !== 'none' && g.colorField && (
                    <Swatches colors={g.colors} value={profile[g.colorField] || g.colors[0]} onPick={c => change({ [g.colorField]: c })} />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
