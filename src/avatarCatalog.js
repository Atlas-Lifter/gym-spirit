// 아바타 꾸미기에서 고르는 항목 목록 (탭 · 고를 것 · 색 · 미리보기 자리)
// · field: 프로필에 저장하는 이름, colorField: 그 항목의 색
// · thumb: 고르기 칸에 보여 줄 아바타 부분 (head 얼굴 · top 상체 · bottom 하체 · feet 발 · full 전신)
// · only: 'male' | 'female' 이면 그 성별에서만 보인다
// 새 옷·장식 그림을 넣으면 여기에 한 줄 더하면 된다 (그림 파일 이름 = value)
import { ACC_COLORS, BOTTOM_COLORS, HAIR_COLORS, SHIRT_COLORS } from './data/catalog.js';
import { AVATAR_SHOE_COLORS } from './avatarOptions.js';
import { avatarHas } from './photoAvatar.jsx';

export const TATTOO_COLORS = ['#171717', '#ef4444', '#3b82f6', '#10b981', '#f59e0b'];

const o = (value, label, extra = {}) => ({ value, label, ...extra });

export const STUDIO_TABS = [
  { key: 'base', label: '기본', icon: '🧍' },
  {
    key: 'hair', label: '헤어', icon: '💇', groups: [
      { field: 'hairStyle', colorField: 'hairColor', colors: HAIR_COLORS, def: 'classic', thumb: 'head', title: '헤어스타일', options: [
        o('none', '민머리'), o('crew', '크루컷'), o('short', '짧은머리'), o('classic', '투블럭'), o('spiky', '스파이키'), o('pompadour', '포마드'),
        o('sidepart', '가르마'), o('curtain', '5:5 가르마'), o('slick', '올백'), o('wolf', '울프컷'), o('mullet', '멀릿'), o('manbun', '언더컷 묶음'), o('perm', '펌'), o('afro', '아프로'),
        o('pixie', '픽시컷'), o('bob', '단발'), o('long', '긴머리'), o('ponytail', '포니테일'), o('twintail', '양갈래'), o('bun', '올림머리'), o('braids', '땋은머리'), o('dreads', '레게머리'),
      ] },
      { field: 'facialHair', colorField: 'hairColor', colors: HAIR_COLORS, def: 'none', thumb: 'head', title: '수염', only: 'male', options: [
        o('none', '없음'), o('stubble', '짧은 수염'), o('mustache', '콧수염'), o('goatee', '턱수염'), o('beard', '풀 비어드'),
      ] },
    ],
  },
  {
    key: 'top', label: '상의', icon: '👕', groups: [
      { field: 'topStyle', colorField: 'shirtColor', colors: SHIRT_COLORS, def: 'tshirt', thumb: 'top', options: [
        o('tshirt', '티셔츠'), o('oversized', '오버핏 티'), o('compression', '컴프레션'), o('tank', '민소매'), o('croptank', '크롭 나시', { only: 'female' }),
        o('stringer', '스트링어', { only: 'male' }), o('sleevehoodie', '민소매 후디', { only: 'male' }), o('hoodie', '후드티', { femaleLabel: '크롭 후디' }),
        o('zipup', '집업 자켓'), o('sweatshirt', '맨투맨'), o('windbreaker', '바람막이'), o('padvest', '패딩 조끼'), o('croplong', '크롭 긴팔', { only: 'female' }),
        o('singlet', '싱글렛'), o('none', '상의 탈의', { femaleLabel: '스포츠 브라' }),
      ] },
    ],
  },
  {
    key: 'bottom', label: '하의', icon: '🩳', groups: [
      { field: 'bottomStyle', colorField: 'bottomColor', colors: BOTTOM_COLORS, def: 'shorts', thumb: 'bottom', title: '바지', noColor: true, options: [
        o('shorts', '반바지'), o('sweatshorts', '스웻 반바지'), o('cargo', '카고 반바지'), o('basketball', '농구 반바지'), o('boardshorts', '보드숏', { only: 'male' }),
        o('bikeshorts', '사이클 쇼츠'), o('skort', '테니스 스커트', { only: 'female' }), o('joggers', '조거 팬츠'), o('trackpants', '트랙 팬츠'), o('leggings', '레깅스'),
        o('flare', '플레어 팬츠', { only: 'female' }),
      ] },
      { field: 'bottomStyle', colorField: 'bottomColor', colors: BOTTOM_COLORS, def: 'shorts', thumb: 'full', title: '수영복·대회복', options: [
        o('trunks', '스포츠모델 트렁크', { only: 'male' }), o('posingbrief', '포징 팬티', { only: 'male' }),
        o('bikini', '비키니', { only: 'female' }), o('compbikini', '대회 비키니 (하이컷)', { only: 'female' }), o('swimsuit', '원피스 수영복', { only: 'female' }),
      ] },
    ],
  },
  {
    key: 'shoes', label: '신발', icon: '👟', groups: [
      { field: 'shoeStyle', colorField: 'shoeColor', colors: AVATAR_SHOE_COLORS, def: 'runner', thumb: 'feet', options: [o('runner', '러닝화'), o('court', '코트 스니커즈'), o('hightops', '하이탑'), o('liftshoes', '역도화'), o('slides', '슬리퍼'), o('socks', '양말만'), o('none', '맨발')] },
    ],
  },
  {
    key: 'head', label: '모자·안경', icon: '🧢', groups: [
      { field: 'hat', colorField: 'hatColor', colors: ACC_COLORS, def: 'none', thumb: 'head', title: '모자·밴드', options: [
        o('none', '없음'), o('headband', '헤어밴드'), o('cap', '스냅백'), o('backcap', '뒤로 쓴 캡'), o('bucket', '버킷햇'), o('visor', '썬캡'), o('beanie', '비니'), o('bandana', '반다나'), o('swimcap', '수영모'),
      ] },
      { field: 'faceAcc', colorField: 'faceAccColor', colors: ACC_COLORS, def: 'none', thumb: 'head', title: '안경·마스크', options: [
        o('none', '없음'), o('glasses', '뿔테안경'), o('sunglasses', '선글라스'), o('shield', '스포츠 선글라스'), o('goggles', '스포츠 고글'), o('mask', '마스크'),
      ] },
    ],
  },
  {
    key: 'gear', label: '장비', icon: '🎒', groups: [
      { field: 'neckAcc', colorField: 'neckAccColor', colors: ACC_COLORS, def: 'none', thumb: 'top', title: '목', options: [
        o('none', '없음'), o('chain', '체인 목걸이'), o('dogtag', '군번줄'), o('medal', '메달'), o('whistle', '호루라기'), o('towel', '스포츠 수건'), o('headphones', '헤드폰'),
      ] },
      { field: 'bodyAcc', colorField: 'bodyAccColor', colors: ACC_COLORS, def: 'none', thumb: 'full', title: '몸', options: [
        o('none', '없음'), o('belt', '리프팅 벨트'), o('wraps', '손목 보호대'), o('gloves', '헬스 장갑'), o('kneesleeve', '무릎 보호대'), o('elbowsleeve', '팔꿈치 보호대'), o('armband', '암밴드'), o('vest', '중량 조끼'), o('bag', '크로스백'), o('backpack', '백팩'),
      ] },
    ],
  },
  {
    key: 'fx', label: '타투·오라', icon: '✨', groups: [
      { field: 'tattoo', colorField: 'tattooColor', colors: TATTOO_COLORS, def: 'none', thumb: 'full', title: '타투·흉터', options: [
        o('none', '없음'), o('scar', '상처'), o('cross', '눈밑 십자가'), o('chest_tribal', '가슴 트라이벌'), o('arm_tribal', '팔 트라이벌'),
      ] },
      { field: 'aura', colorField: 'auraColor', colors: ACC_COLORS, def: 'none', thumb: 'full', title: '오라', options: [
        o('none', '없음'), o('glow', '은은한 빛'), o('fire', '불꽃'), o('lightning', '번개'), o('frost', '서리'), o('dark', '암흑'), o('sweat', '땀방울'),
      ] },
    ],
  },
];

export const EXPRESSIONS = [o('normal', '기본'), o('smile', '미소'), o('angry', '진지'), o('effort', '기합'), o('wink', '윙크'), o('shout', '함성')];

// 이 성별에서 보일 항목 (그림이 있는 것만)
export const visibleOptions = (group, gender) => group.options
  .filter(opt => (!opt.only || opt.only === gender) && avatarHas(gender, group.field, opt.value))
  .map(opt => ({ ...opt, label: gender === 'female' && opt.femaleLabel ? opt.femaleLabel : opt.label }));
