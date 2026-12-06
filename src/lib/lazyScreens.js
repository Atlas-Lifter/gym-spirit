import { lazy } from 'react';
import { reloadOnce } from './reloadOnce.js';
import { loadGuides } from './guides.js';
import { loadBodyPaths } from '../components/BodyMap.jsx';

// 첫 화면(운동 탭)에 필요 없는 화면은 따로 나눠 받는다. 첫 화면이 뜬 뒤 쉬는 틈에 미리 받아 두어 탭을 눌러도 바로 뜬다
const LOADERS = {
  DietScreen: () => import('../screens/DietScreen.jsx'),
  CardioScreen: () => import('../screens/CardioScreen.jsx'),
  Onboarding: () => import('../screens/Onboarding.jsx'),
  AnalysisTab: () => import('../screens/tabs/AnalysisTab.jsx'),
  ProgramTab: () => import('../screens/tabs/ProgramTab.jsx'),
  RankingScreen: () => import('../screens/tabs/RankingScreen.jsx'),
  ProfileTab: () => import('../screens/tabs/ProfileTab.jsx'),
  CalendarPopup: () => import('../screens/CalendarPopup.jsx'),
  AvatarStudio: () => import('../components/AvatarStudio.jsx'),
  RoutineLoader: () => import('../components/RoutineLoader.jsx'),
};
const named = (name) => lazy(() => LOADERS[name]().then(m => ({ default: m[name] })).catch((e) => { reloadOnce(); throw e; }));
export const L = Object.fromEntries(Object.keys(LOADERS).map(k => [k, named(k)]));

let prefetched = false;
export const prefetchScreens = () => {
  if (prefetched) return; prefetched = true;
  const run = () => Object.values(LOADERS).reduce((p, f) => p.then(() => f().catch(() => {})), Promise.resolve())
    .then(() => loadGuides()).catch(() => {})
    .then(() => loadBodyPaths()).catch(() => {});
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 4000 }); else setTimeout(run, 2500);
};
