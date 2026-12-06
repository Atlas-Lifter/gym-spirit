import { useEffect, useState } from 'react';
import { reloadOnce } from './reloadOnce.js';

// 운동 설명서·요령 데이터(합쳐서 약 230KB)는 처음 쓸 때 따로 받는다 (첫 화면을 빨리 띄우려고)
let G = null, T = null, V = {}, loading = null;
const subs = new Set();
export const loadGuides = () => (loading ||= Promise.all([import('../exerciseGuides.js'), import('../data/exerciseTips.js'), import('../data/guidesV2.json')])
  .then(([g, t, v]) => { G = g.EXERCISE_GUIDES; T = t.EXERCISE_TIPS; V = v.default || v; subs.forEach(f => f()); return { G, T, V }; })
  .catch((e) => { loading = null; reloadOnce(); throw e; }));
export const guidesNow = () => (G ? { G, T, V } : null);
// active 일 때만 받아 온다. 받은 뒤에는 { G: 설명서, T: 요령, V: 단계 사진이 있는 자세한 설명서(GPT) }, 아직이면 null
export const useGuides = (active = true) => {
  const [, bump] = useState(0);
  useEffect(() => {
    if (!active || G) return undefined;
    const f = () => bump(n => n + 1);
    subs.add(f); loadGuides();
    return () => { subs.delete(f); };
  }, [active]);
  return G ? { G, T, V } : null;
};
