// 앱을 켜 둔 채 새 버전이 배포되면 예전 조각 파일이 없어 못 받을 수 있다 → 한 번만 새로고침해서 새 버전으로
export const reloadOnce = () => {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return; // 인터넷이 끊겨서 못 받은 것은 새로고침해도 소용없다
  try { if (sessionStorage.getItem('gs-chunk-reload')) return; sessionStorage.setItem('gs-chunk-reload', '1'); } catch (e) { return; }
  window.location.reload();
};
