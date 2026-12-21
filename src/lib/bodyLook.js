// 실제 사람처럼 보이게: 피부 재질(오일 윤기·피부 속 붉은 빛), 털·속눈썹, 무대 조명
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// glTF 로 받은 모형의 재질을 손본다
export function dressModel(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    const m = o.material; const name = m.name || '';
    if (name.startsWith('Human.body')) {
      const p = new THREE.MeshPhysicalMaterial({
        name, map: m.map, normalMap: m.normalMap, normalScale: new THREE.Vector2(1, 1),
        roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap, roughness: 1, metalness: m.metalnessMap ? 1 : 0,
        // 피부 가장자리가 살짝 붉게 비치는 느낌(피부 속 빛) + 대회 오일의 얇은 윤기
        sheen: 0.35, sheenColor: new THREE.Color(1.0, 0.55, 0.4), sheenRoughness: 0.45,
        clearcoat: 0.16, clearcoatRoughness: 0.38, specularIntensity: 0.55, envMapIntensity: 0.9,
      });
      p.side = THREE.FrontSide;
      o.material = p; m.dispose();
    } else {
      // 눈썹·속눈썹·머리카락: 반사 없이, 투명한 부분은 잘라낸다
      const eye = /high-poly|low-poly/i.test(name);
      const fine = /lash|brow/i.test(name);
      // 눈썹·속눈썹은 털 끝이 부드럽게 비치도록 반투명으로, 몸 다음에 그린다
      m.transparent = fine; m.depthWrite = !fine; m.alphaTest = fine ? 0.02 : 0.3; m.side = THREE.DoubleSide;
      if (fine) o.renderOrder = 2;
      m.roughness = eye ? 0.12 : 1; m.metalness = 0; m.envMapIntensity = eye ? 1 : 0.15;
      if (fine) m.color?.setRGB(0.12, 0.1, 0.09);
      if (eye) m.color?.setRGB(0.92, 0.88, 0.86);
    }
  });
}

// 대회 무대 조명: 위에서 내리꽂는 스포트, 양옆 뒤 금빛 테두리, 앞 보조광, 은은한 반사 환경
export function stageLights(scene, renderer, { shadow = true } = {}) {
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  scene.environment = env; scene.environmentIntensity = 0.5;
  const lights = [];
  lights.push(new THREE.HemisphereLight(0xfff1dc, 0x3a2a1e, 0.75));
  const spot = new THREE.SpotLight(0xfff2de, 36, 9, Math.PI / 6, 0.5, 1.2);
  spot.position.set(0.6, 4, 2.8); spot.target.position.set(0, 1, 0);
  if (shadow) { spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0004; spot.shadow.normalBias = 0.02; }
  lights.push(spot, spot.target);
  const rimL = new THREE.DirectionalLight(0xffd59a, 2.2); rimL.position.set(-3, 2.5, -2);
  const rimR = new THREE.DirectionalLight(0xffc77a, 1.6); rimR.position.set(3, 2, -2.5);
  const fill = new THREE.DirectionalLight(0xfff6ee, 1.35); fill.position.set(0.3, 1.1, 4);
  lights.push(rimL, rimR, fill);
  scene.add(...lights);
  return { env, lights };
}
