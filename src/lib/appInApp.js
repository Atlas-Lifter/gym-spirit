// 앱 속 앱(해부학 아틀라스·포징 스튜디오) 공통 껍데기 동작
// - 휴대폰 뒤로 가기(안드로이드 버튼·iOS 쓸어 넘기기)를 누르면 앱 안에서 한 단계씩 뒤로, 더 갈 곳이 없으면 앱을 닫음
// - 열려 있는 동안 뒤 화면이 스크롤되지 않게 고정
// - 열 때 아래에서 올라오고, 닫을 때 아래로 내려감
// - 컴퓨터에서는 Esc 로 뒤로
import { useCallback, useEffect, useRef, useState } from 'react';

const CSS = `
@keyframes aiaIn { from { transform: translateY(6%); opacity: .2; } to { transform: none; opacity: 1; } }
@keyframes aiaOut { from { transform: none; opacity: 1; } to { transform: translateY(8%); opacity: 0; } }
.aia-in { animation: aiaIn .32s cubic-bezier(.16,1,.3,1) both; }
.aia-out { animation: aiaOut .22s ease-in both; pointer-events: none; }
.aia-scroll { overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
@media (prefers-reduced-motion: reduce) { .aia-in, .aia-out { animation-duration: .01s; } }
`;
let cssAdded = false;
let openCount = 0;

// onBack(): 앱 안에서 뒤로 갈 곳이 있으면 처리하고 true, 없으면 false(→ 앱 닫힘)
export function useAppInApp(onClose, onBack) {
  const [closing, setClosing] = useState(false);
  const backRef = useRef(onBack); backRef.current = onBack;
  const closeRef = useRef(onClose); closeRef.current = onClose;
  const leftByHistory = useRef(false);
  const done = useRef(false);

  const finish = useCallback(() => {
    if (done.current) return; done.current = true;
    setClosing(true);
    setTimeout(() => closeRef.current?.(), 200);
  }, []);

  useEffect(() => {
    if (!cssAdded) { const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); cssAdded = true; }
    // 뒤 화면 스크롤 막기
    openCount += 1;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // 뒤로 가기 한 칸 만들어 두기
    const tag = `aia-${Date.now()}-${Math.random()}`;
    window.history.pushState({ ...(window.history.state || {}), aia: tag }, '');
    const onPop = () => {
      if (done.current) return;
      if (backRef.current?.()) window.history.pushState({ ...(window.history.state || {}), aia: tag }, '');
      else { leftByHistory.current = true; finish(); }
    };
    const onKey = (e) => { if (e.key === 'Escape' && !done.current) { if (!backRef.current?.()) finish(); } };
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
      openCount -= 1;
      if (openCount <= 0) document.body.style.overflow = prev === 'hidden' ? '' : prev;
      // 닫기 버튼으로 닫았으면 만들어 둔 한 칸을 지움
      if (!leftByHistory.current && window.history.state?.aia === tag) window.history.back();
    };
  }, [finish]);

  return { close: finish, shellClass: closing ? 'aia-out' : 'aia-in' };
}
