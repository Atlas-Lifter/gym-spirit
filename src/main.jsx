import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';
const root = createRoot(document.getElementById('root'));
// 개발 서버에서 ?bossgallery 로 열면 레이드 보스 그림 모음 (배포본에는 포함되지 않음)
if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('bossgallery')) {
  import('./dev/BossGallery.jsx').then(m => root.render(<m.default />));
} else {
  root.render(<App />);
}

// 홈 화면 앱 설치·오프라인을 위한 서비스 워커 (배포본에서만)
// 새 버전 배포 뒤 예전 조각 파일을 못 받으면 한 번 새로고침 (잘 열리면 표시를 지운다)
window.addEventListener('vite:preloadError', (e) => { e.preventDefault(); try { if (!sessionStorage.getItem('gs-chunk-reload')) { sessionStorage.setItem('gs-chunk-reload', '1'); window.location.reload(); } } catch (err) {} });
window.addEventListener('load', () => setTimeout(() => { try { sessionStorage.removeItem('gs-chunk-reload'); } catch (e) {} }, 10000));
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}
