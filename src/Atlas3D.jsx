// 3D 근육 보기 — BodyParts3D(© DBCLS, CC BY 4.0) 모형
// 드래그로 돌리고, 두 손가락으로 확대, 근육을 누르면 그 근육으로 이동
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// 3D 자료에 없는 근육(광배근·복직근 등)은 그림으로만 보여 줌
export const NO_3D = new Set(['lats', 'multifidus', 'ql', 'rectus_abd', 'int_oblique', 'transversus']);
export const has3D = (id) => !NO_3D.has(id);
export const BP3D_CREDIT = 'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International';

let cache = null;
const loadBody = () => {
  if (!cache) {
    cache = new GLTFLoader().loadAsync('/atlas/body3d.glb').then((g) => {
      g.scene.traverse((o) => { if (o.isMesh) o.geometry.computeVertexNormals(); });
      return g.scene;
    });
    cache.catch(() => { cache = null; });
  }
  return cache;
};

// 좌우 한 쌍인 근육은 몸 오른쪽 하나만 잡아서 확대(가운데를 지나는 근육은 전체)
const oneSide = (mesh) => {
  if (mesh.userData.box) return mesh.userData.box;
  const p = mesh.geometry.attributes.position; const v = new THREE.Vector3();
  const all = new THREE.Box3(); const right = new THREE.Box3(); let crossMid = false;
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i);
    const x = v.x; v.applyMatrix4(mesh.matrixWorld); all.expandByPoint(v);
    if (x < 0) right.expandByPoint(v);
    if (Math.abs(x) < 400) crossMid = true; // 몸 가운데 약 1cm 안
  }
  mesh.userData.box = crossMid || right.isEmpty() ? all : right;
  return mesh.userData.box;
};

const C = { hot: 0xff3b1f, muscle: 0xd9b7a6, bone: 0xf1ead8 };

export default function Atlas3D({ id, side = 'front', onPick, height = 400 }) {
  const box = useRef(null);
  const api = useRef({});
  const [state, setState] = useState('loading');
  const [fade, setFade] = useState(0.35); // 다른 근육 진하기
  const [bones, setBones] = useState(true);

  // 장면 만들기(한 번)
  useEffect(() => {
    const el = box.current;
    let alive = true;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(el.clientWidth, height);
    el.appendChild(renderer.domElement);
    // 컴퓨터: 마우스 휠은 화면 스크롤, 트랙패드 확대·Ctrl+휠일 때만 3D 확대
    const wheel = (e) => { if (!e.ctrlKey) e.stopPropagation(); };
    el.addEventListener('wheel', wheel, { capture: true });
    renderer.domElement.style.touchAction = 'none';
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(30, el.clientWidth / height, 0.01, 20);
    scene.add(cam);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7d70, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(0.4, 0.6, 1); cam.add(key);
    const ctl = new OrbitControls(cam, renderer.domElement);
    ctl.enableDamping = true; ctl.enablePan = false; ctl.minDistance = 0.12; ctl.maxDistance = 3.2;
    let raf = 0;
    const draw = () => { raf = 0; ctl.update(); renderer.render(scene, cam); };
    const ask = () => { if (!raf) raf = requestAnimationFrame(draw); };
    ctl.addEventListener('change', ask);
    // 살짝 움직이는 동안은 계속 그리기(관성)
    const loop = () => { if (!alive) return; if (ctl.update()) renderer.render(scene, cam); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);

    const ro = new ResizeObserver(() => { const w = el.clientWidth; renderer.setSize(w, height); cam.aspect = w / height; cam.updateProjectionMatrix(); ask(); });
    ro.observe(el);

    // 누른 근육으로 이동(드래그와 구분)
    const ray = new THREE.Raycaster(); let down = null;
    const pd = (e) => { down = [e.clientX, e.clientY]; };
    const pu = (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || !api.current.root) return;
      const r = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), cam);
      const hit = ray.intersectObjects(api.current.root.children.filter(o => o.visible && !o.name.startsWith('_')), false)[0];
      if (hit && api.current.onPick) api.current.onPick(hit.object.name);
    };
    renderer.domElement.addEventListener('pointerdown', pd);
    renderer.domElement.addEventListener('pointerup', pu);

    api.current = { ...api.current, scene, cam, ctl, ask, renderer };
    loadBody().then((root) => {
      if (!alive) return;
      root.traverse((o) => {
        if (!o.isMesh) return;
        o.material = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0, side: THREE.DoubleSide });
      });
      root.updateMatrixWorld(true);
      scene.add(root);
      api.current.root = root.children[0]?.isMesh ? root : root.children[0];
      setState('ok');
    }).catch(() => alive && setState('fail'));

    return () => {
      alive = false; ro.disconnect(); ctl.dispose(); el.removeEventListener('wheel', wheel, { capture: true });
      renderer.domElement.removeEventListener('pointerdown', pd);
      renderer.domElement.removeEventListener('pointerup', pu);
      if (api.current.root) scene.remove(api.current.root.parent === scene ? api.current.root : api.current.root.parent);
      renderer.dispose(); el.removeChild(renderer.domElement);
    };
  }, [height]);

  useEffect(() => { api.current.onPick = onPick; }, [onPick]);

  // 색칠과 카메라 맞추기
  useEffect(() => {
    const a = api.current; if (state !== 'ok' || !a.root) return;
    const op = fade;
    a.root.children.forEach((o) => {
      const m = o.material; const hot = o.name === id;
      const bone = o.name === '_bone';
      o.visible = bone ? bones : (hot || op > 0.02);
      m.color.setHex(hot ? C.hot : bone ? C.bone : C.muscle);
      m.emissive.setHex(hot ? 0x5a0a00 : 0x000000);
      const t = !hot && !bone && op < 0.99;
      m.transparent = t; m.opacity = t ? op : 1; m.depthWrite = !t;
      o.renderOrder = t ? 2 : hot ? 0 : 1;
      m.needsUpdate = true;
    });
    a.ask();
  }, [id, fade, bones, state]);

  // 근육이 바뀌면 그 근육을 가운데로
  const focus = (dir) => {
    const a = api.current; if (!a.root) return;
    const t = a.root.children.find(o => o.name === id);
    const bb = t ? oneSide(t) : new THREE.Box3().setFromObject(a.root);
    const c = bb.getCenter(new THREE.Vector3()); const s = bb.getSize(new THREE.Vector3());
    const r = Math.max(0.55, Math.max(s.x, s.y) * 3.4);
    // 처음엔 몸 오른쪽으로 살짝 돌아간 각도(한쪽 근육이 잘 보이게)
    const v = dir ? { front: [0, 0.05, 1], back: [0, 0.05, -1], left: [1, 0.05, 0], right: [-1, 0.05, 0] }[dir]
      : side === 'back' ? [-0.4, 0.08, -1] : [-0.4, 0.08, 1];
    a.ctl.target.copy(c);
    a.cam.position.set(c.x + v[0] * r, c.y + v[1] * r, c.z + v[2] * r);
    a.cam.lookAt(c); a.ctl.update(); a.ask();
  };
  useEffect(() => {
    if (state !== 'ok') return;
    focus();
  }, [id, side, state]); // eslint-disable-line react-hooks/exhaustive-deps

  const pill = 'px-2.5 py-1 rounded-md text-[11px] font-black';
  return (
    <div>
      <div className="relative">
      <div ref={box} style={{ height }} className="w-full" />
      {state !== 'ok' && (
        <div className="absolute inset-0 flex items-center justify-center text-xs font-black text-neutral-400">
          {state === 'loading' ? '3D 모형 불러오는 중… (약 3MB)' : '3D 모형을 불러오지 못했어요'}
        </div>
      )}
      {state === 'ok' && <>
        <div className="absolute bottom-2 left-3 right-3 flex flex-col gap-1.5">
          <div className="flex items-center gap-2 bg-white/90 backdrop-blur rounded-xl px-3 py-1.5 shadow-sm">
            <span className="text-[10px] font-black text-neutral-500 flex-shrink-0">겉 근육</span>
            <input type="range" min="0" max="1" step="0.05" value={fade} onChange={(e) => setFade(+e.target.value)} className="flex-1 accent-rose-500" aria-label="다른 근육 진하기" />
            <button onClick={() => setBones(b => !b)} className={`${pill} ${bones ? 'bg-neutral-900 text-white' : 'bg-neutral-100 text-neutral-500'}`}>뼈</button>
          </div>
          <div className="flex justify-center gap-1 bg-white/90 backdrop-blur p-0.5 rounded-lg shadow-sm self-center">
            {[['front', '앞'], ['back', '뒤'], ['left', '왼쪽'], ['right', '오른쪽']].map(([d, l]) => <button key={d} onClick={() => focus(d)} className={`${pill} text-neutral-600 active:bg-neutral-200`}>{l}</button>)}
          </div>
        </div>
        <div className="absolute top-12 left-4 text-[10px] font-bold text-neutral-400 pointer-events-none">드래그로 돌리기 · 근육을 누르면 이동</div>
      </>}
      </div>
      <div className="text-[9px] font-bold text-neutral-400 text-center mt-1 px-4">3D 모형: {BP3D_CREDIT}</div>
    </div>
  );
}
