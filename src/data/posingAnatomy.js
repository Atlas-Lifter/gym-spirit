// 대회 포징 가이드 '근육 해부도': 포즈마다 심사위원이 보는 근육과 그림 위 이름표 위치
// 그림: public/posing/anat-<포즈id>.webp (GPT 로 그린 근육 해부 모형, 완성 포즈와 같은 자세·구도)
// spots: { 근육키: [x%, y%] } 그림 안 위치 (0~100). 없으면 이름표 없이 목록만 보여 준다

export const MUSCLES = {
  trap: { name: '승모근', en: 'Trapezius', note: '목과 어깨를 잇는 근육. 너무 솟으면 어깨가 좁아 보이고, 후면에서는 위·중·아래 결이 갈라져야 한다' },
  delt: { name: '삼각근', en: 'Deltoids', note: '어깨 폭과 둥근 볼륨을 만든다. 전면·측면·후면 세 갈래가 모두 갈라져 보여야 좋은 점수' },
  rearDelt: { name: '후면 삼각근', en: 'Rear Deltoid', note: '후면 포즈에서 어깨 뒤를 둥글게 채운다. 약하면 등 위쪽이 평평해 보인다' },
  pec: { name: '대흉근', en: 'Pectoralis Major', note: '가슴의 두께와 윗가슴 볼륨. 사이드 체스트에서 가장 크게 평가된다' },
  bicep: { name: '상완이두근', en: 'Biceps', note: '꼭대기(피크)와 두께. 손목을 바깥으로 돌려야 피크가 솟는다' },
  tricep: { name: '상완삼두근', en: 'Triceps', note: '팔 크기의 2/3를 차지한다. 말굽 모양의 갈래가 보이도록 팔꿈치를 펴고 조인다' },
  forearm: { name: '전완근', en: 'Forearms', note: '주먹을 쥐면 결이 드러난다. 팔 전체의 균형을 마무리한다' },
  abs: { name: '복직근', en: 'Rectus Abdominis', note: '식스팩. 숨을 내쉬고 조여야 칸이 깊게 갈라진다' },
  oblique: { name: '외복사근', en: 'External Obliques', note: '옆구리. 선명하되 두꺼우면 허리가 넓어 보인다' },
  serratus: { name: '전거근', en: 'Serratus Anterior', note: '갈비뼈 위 톱니 모양. 컨디션(체지방)이 낮을수록 선명하다' },
  lat: { name: '광배근', en: 'Latissimus Dorsi', note: '등 넓이와 V 테이퍼. 랫 스프레드에서 날개처럼 펼쳐져야 한다' },
  teres: { name: '대원근·극하근', en: 'Teres & Infraspinatus', note: '견갑골 위 작은 근육들. 후면에서 등의 입체감(크리스마스 트리 위쪽)을 만든다' },
  erector: { name: '척추기립근', en: 'Erector Spinae', note: '허리 아래 양쪽 기둥. 갈라짐이 선명하면 "크리스마스 트리"가 보인다' },
  glute: { name: '대둔근', en: 'Gluteus Maximus', note: '엉덩이의 볼륨과 선명도. 비키니·웰니스에서 가장 중요하게 본다' },
  gluteMed: { name: '중둔근', en: 'Gluteus Medius', note: '엉덩이 위 옆쪽. 둥근 엉덩이 윗선과 골반 라인을 만든다' },
  quad: { name: '대퇴사두근', en: 'Quadriceps', note: '허벅지 앞. 바깥(외측광근) 스윕과 갈래 분리가 핵심' },
  vmo: { name: '내측광근', en: 'Vastus Medialis', note: '무릎 안쪽 위 "눈물방울". 정면 포즈에서 하체 완성도를 보여 준다' },
  adductor: { name: '내전근', en: 'Adductors', note: '허벅지 안쪽. 다리 사이 간격과 하체 볼륨을 채운다' },
  ham: { name: '햄스트링', en: 'Hamstrings', note: '허벅지 뒤. 측면·후면에서 대둔근과 갈라지는 선이 보여야 한다' },
  calf: { name: '비복근', en: 'Gastrocnemius', note: '종아리. 발끝을 세우거나 뒤꿈치를 들면 다이아몬드 모양이 드러난다' },
};

const FRONT = ['delt', 'pec', 'bicep', 'abs', 'oblique', 'quad', 'vmo', 'calf'];
const BACK = ['trap', 'rearDelt', 'teres', 'lat', 'erector', 'glute', 'ham', 'calf'];
const SIDE = ['delt', 'pec', 'tricep', 'oblique', 'quad', 'ham', 'glute', 'calf'];

// 포즈별 근육 (앞쪽일수록 그 포즈에서 중요)
export const POSE_MUSCLES = {
  bb_front_relax: ['delt', 'lat', 'abs', 'oblique', 'quad', 'vmo', 'calf'],
  bb_side_relax: SIDE,
  bb_back_relax: BACK,
  bb_fdb: ['bicep', 'delt', 'forearm', 'pec', 'abs', 'serratus', 'quad', 'vmo', 'calf'],
  bb_fls: ['lat', 'delt', 'pec', 'abs', 'oblique', 'quad', 'calf'],
  bb_side_chest: ['pec', 'delt', 'bicep', 'serratus', 'quad', 'ham', 'calf'],
  bb_bdb: ['bicep', 'rearDelt', 'trap', 'teres', 'lat', 'erector', 'glute', 'ham', 'calf'],
  bb_bls: ['lat', 'teres', 'rearDelt', 'trap', 'erector', 'glute', 'ham', 'calf'],
  bb_side_tri: ['tricep', 'delt', 'pec', 'oblique', 'quad', 'ham', 'calf'],
  bb_abs: ['abs', 'oblique', 'serratus', 'quad', 'vmo', 'adductor', 'delt'],
  bb_mm: ['trap', 'delt', 'pec', 'bicep', 'forearm', 'abs', 'quad'],
  cl_vacuum: ['abs', 'oblique', 'serratus', 'lat', 'delt', 'quad', 'vmo'],
  mp_front: ['delt', 'pec', 'abs', 'oblique', 'serratus', 'lat', 'bicep'],
  mp_side: ['delt', 'pec', 'tricep', 'abs', 'oblique', 'lat'],
  mp_back: ['trap', 'rearDelt', 'teres', 'lat', 'erector', 'tricep'],
  bk_front: ['delt', 'abs', 'oblique', 'gluteMed', 'quad', 'adductor', 'calf'],
  bk_side: ['glute', 'ham', 'delt', 'abs', 'quad', 'calf'],
  bk_back: ['glute', 'gluteMed', 'ham', 'lat', 'rearDelt', 'erector', 'calf'],
  fg_front: ['delt', 'lat', 'abs', 'oblique', 'quad', 'vmo', 'calf'],
  fg_side: ['delt', 'tricep', 'glute', 'ham', 'quad', 'calf'],
  fg_back: ['rearDelt', 'trap', 'lat', 'erector', 'glute', 'ham', 'calf'],
  wl_front: ['quad', 'adductor', 'gluteMed', 'delt', 'abs', 'oblique'],
  wl_side: ['glute', 'ham', 'quad', 'calf', 'delt', 'abs'],
  wl_back: ['glute', 'gluteMed', 'ham', 'calf', 'lat', 'erector'],
  wp_front_relax: ['delt', 'lat', 'abs', 'oblique', 'quad', 'vmo', 'calf'],
  wp_fdb: ['bicep', 'delt', 'forearm', 'abs', 'serratus', 'quad', 'vmo', 'calf'],
  wp_side_chest: ['pec', 'delt', 'bicep', 'quad', 'ham', 'calf'],
  wp_bdb: ['bicep', 'rearDelt', 'trap', 'teres', 'lat', 'erector', 'glute', 'ham', 'calf'],
  wp_side_tri: ['tricep', 'delt', 'oblique', 'quad', 'ham', 'calf'],
  wp_abs: ['abs', 'oblique', 'serratus', 'quad', 'vmo', 'adductor'],
};

// 그림 위 이름표 위치 [x%, y%] (그림을 보고 직접 맞춘 값)
export const SPOTS = {};

export const anatImg = (id) => `/posing/anat-${id}.webp`;
export { FRONT, BACK, SIDE };
