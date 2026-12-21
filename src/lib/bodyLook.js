// 실제 사람처럼 보이게: 피부 재질(오일 윤기·피부 속 붉은 빛), 털·속눈썹, 무대 조명
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// 피부 미세결(모공·잔주름) 그림: 몸 전체에 타일로 반복해 가까이서도 플라스틱처럼 안 보이게
let DETAIL = null;
const detailMap = () => {
  if (!DETAIL) {
    DETAIL = new THREE.TextureLoader().load('/posing/3d/skin_detail.webp?v=1');
    DETAIL.wrapS = DETAIL.wrapT = THREE.RepeatWrapping; DETAIL.colorSpace = THREE.NoColorSpace; DETAIL.anisotropy = 4;
  }
  return DETAIL;
};

// 빛이 피부 속으로 스며 그늘 경계가 붉고 부드럽게 번지는 느낌(피부 밑 산란 근사)
const SKIN_DIFFUSE = `
	float nlRaw = dot( geometryNormal, directLight.direction );
	float nlWrap = saturate( ( nlRaw + 0.5 ) / 1.5 );
	vec3 nlSkin = vec3( saturate( nlRaw ) ) + ( nlWrap - saturate( nlRaw ) ) * vec3( 0.55, 0.2, 0.1 );
	reflectedLight.directDiffuse += nlSkin * directLight.color * BRDF_Lambert( material.diffuseColor );`;

function skinShader(p, U) {
  p.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uFlex;\nattribute vec4 color;')
      // 힘을 줄 때 근육이 더 부풀어 오른다(정점 색 R = 근육 높이, 0.5 = 0, ±2cm)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * ( ( color.r - 0.5 ) * 0.04 * 0.4 * uFlex );');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D detailMap;\nuniform float detailRepeat;\nuniform float detailScale;')
      .replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale;\n\tvec3 dN = texture2D( detailMap, vNormalMapUv * detailRepeat ).xyz * 2.0 - 1.0;\n\tmapN.xy += dN.xy * detailScale;')
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(
        '\treflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );\n}', SKIN_DIFFUSE + '\n}'));
  };
  p.customProgramCacheKey = () => 'gs-skin';
}

// glTF 로 받은 모형의 재질을 손본다
export function dressModel(root) {
  const U = { uFlex: { value: 0 }, detailMap: { value: detailMap() }, detailRepeat: { value: 28 }, detailScale: { value: 0.22 } };
  root.userData.skin = U;
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    const m = o.material; const name = m.name || '';
    if (name.startsWith('Human.body')) {
      const p = new THREE.MeshPhysicalMaterial({
        name, map: m.map, normalMap: m.normalMap, normalScale: new THREE.Vector2(1, 1),
        roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap, roughness: 1, metalness: m.metalnessMap ? 1 : 0,
        // 거칠기 그림의 R 에 구운 그늘: 겨드랑이·근육 사이로 들어오는 은은한 주변광을 가린다
        aoMap: m.roughnessMap, aoMapIntensity: 1,
        // 피부 가장자리의 붉은 빛 + 대회 오일의 얇은 윤기
        sheen: 0.3, sheenColor: new THREE.Color(1.0, 0.55, 0.4), sheenRoughness: 0.45,
        clearcoat: 0.16, clearcoatRoughness: 0.38, specularIntensity: 0.55, envMapIntensity: 0.9,
      });
      p.side = THREE.FrontSide;
      skinShader(p, U);
      o.material = p; m.dispose();
    } else {
      // 눈썹·속눈썹·머리카락: 반사 없이, 투명한 부분은 잘라낸다
      const eye = /high-poly|low-poly/i.test(name);
      const fine = /lash|brow/i.test(name);
      // 눈썹·속눈썹은 털 끝이 부드럽게 비치도록 반투명으로, 몸 다음에 그린다
      m.transparent = fine; m.depthWrite = !fine; m.alphaTest = fine ? 0.02 : 0.3; m.side = THREE.DoubleSide;
      if (fine) o.renderOrder = 2;
      m.roughness = eye ? 0.12 : 1; m.metalness = 0; m.envMapIntensity = eye ? 1 : 0.15;
      if (fine) m.color?.setRGB(0.05, 0.04, 0.035);
      if (eye) {
        // 눈: 젖은 각막의 또렷한 반사(눈빛)
        const e = new THREE.MeshPhysicalMaterial({ name, map: m.map, color: new THREE.Color(0.92, 0.88, 0.86), roughness: 0.3,
          clearcoat: 0.6, clearcoatRoughness: 0.03, envMapIntensity: 0.7, alphaTest: 0.3, side: THREE.DoubleSide });
        o.material = e; m.dispose();
      }
    }
  });
}

// 포즈의 힘(0 = 편히 선 자세, 1 = 힘준 포즈)
export const setFlex = (root, v) => { const U = root?.userData.skin; if (U) U.uFlex.value = v; };
export const getFlex = (root) => root?.userData.skin?.uFlex.value ?? 0;
// 힘을 주면 근육 결(법선지도)도 더 또렷하게
export const flexNormal = (root, v) => root?.traverse((o) => { if (o.isMesh && o.material.normalScale && o.material.name.startsWith('Human.body')) o.material.normalScale.setScalar(1 + 0.4 * v); });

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
