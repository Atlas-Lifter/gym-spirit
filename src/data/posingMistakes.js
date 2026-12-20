// 포징 스튜디오: 포즈별 흔한 실수 2개 (그림: public/posing/mis-<포즈id>-<n>.webp, GPT 가 완성 포즈를 실수한 모습으로 고쳐 그림)
// t: 실수 · why: 왜 감점인지 · fix: 고치는 법 · en: 그림 지시 (영어)
export const MISTAKES = {
  bb_front_relax: [
    { t: '배를 내밀고 숨을 참음', why: '허리가 굵어 보이고 복근 선이 사라져 V 테이퍼가 무너집니다.', fix: '숨을 70% 내쉰 상태로 복부를 가볍게 조이고 그 상태에서 짧게 호흡합니다.', en: 'The belly is pushed out and bloated (abdomen relaxed and protruding, waist looks thick), as if holding a big breath.' },
    { t: '어깨가 귀 쪽으로 올라감', why: '목이 짧아 보이고 어깨 폭이 좁아 보입니다.', fix: '어깨를 아래로 누른 채 광배만 옆으로 살짝 펼칩니다.', en: 'The shoulders are shrugged up toward the ears (upper traps raised, neck looks short), arms hanging stiffly.' },
  ],
  bb_side_relax: [
    { t: '상체를 너무 비틀어 포즈처럼 보임', why: '쿼터 턴은 이완 자세라 과한 비틀기는 감점 대상입니다.', fix: '상체는 10~15°만 심사위원 쪽으로 돌리고 골반은 옆을 그대로 봅니다.', en: 'The upper body is twisted strongly (about 60 degrees) toward the camera like a side chest pose, instead of staying almost side-on.' },
    { t: '고개를 심사위원 쪽으로 돌림', why: '옆모습 라인이 깨지고 목이 비틀려 보입니다.', fix: '고개는 몸과 같은 방향(옆)을 보고, 시선만 살짝 심사위원 쪽으로.', en: 'The head is turned fully to face the camera while the body stays side-on, so the neck is twisted.' },
  ],
  bb_back_relax: [
    { t: '고개를 숙임', why: '승모와 목 뒤가 뭉쳐 보이고 등 윗부분 실루엣이 끊깁니다.', fix: '정수리를 위로 끌어올린다는 느낌으로 고개를 세우고 시선은 정면 벽.', en: 'The head is bowed forward and down (chin dropped to the chest, looking at the floor), seen from behind.' },
    { t: '광배를 너무 크게 펼쳐 포즈처럼 보임', why: '릴렉스 자세에서 과하게 펼치면 규정 위반으로 주의를 받습니다.', fix: '팔은 자연스럽게 내리고 광배는 살짝만 펼쳐 넓이를 암시합니다.', en: 'The lats are flared to the maximum with elbows pushed far out, like a full back lat spread, instead of a relaxed stance.' },
  ],
  bb_fdb: [
    { t: '팔꿈치가 어깨보다 처짐', why: '이두가 납작해 보이고 상체가 작아 보입니다.', fix: '위팔을 어깨 높이(바닥과 평행)까지 올리고 팔꿈치를 몸통 옆선보다 살짝 앞으로.', en: 'The elbows drop well BELOW shoulder height: the upper arms angle downward about 30 degrees instead of being level with the shoulders, so the biceps look flat.' },
    { t: '하체 힘을 빼고 상체만 수축', why: '심사위원은 전신을 봅니다. 하체가 풀리면 균형 점수가 깎입니다.', fix: '팔을 올리기 전에 대퇴사두를 먼저 수축하고 끝까지 유지합니다.', en: 'The legs are relaxed and soft: knees slightly bent and turned in, quadriceps NOT flexed, while only the upper body is flexed.' },
  ],
  bb_fls: [
    { t: '어깨를 으쓱 올림', why: '승모가 솟아 목이 사라지고 랫이 오히려 좁아 보입니다.', fix: '어깨를 내린 채 팔꿈치를 앞으로 밀어 광배를 펼칩니다.', en: 'The shoulders are shrugged up toward the ears so the neck disappears and the traps bulge, lats not spread.' },
    { t: '팔꿈치가 뒤로 빠짐', why: '정면에서 광배가 보이지 않아 넓이가 줄어듭니다.', fix: '팔꿈치를 심사위원 쪽 45°로 밀어냅니다.', en: 'The elbows are pulled backward behind the body line (pointing back), so the lats are hidden from the front and the upper body looks narrow.' },
  ],
  bb_side_chest: [
    { t: '가슴을 들지 않아 납작해 보임', why: '이 포즈의 핵심인 가슴 두께가 사라집니다.', fix: '숨을 들이마셔 흉곽을 키우고 가슴을 위로 들어 올립니다.', en: 'The chest is NOT lifted: the ribcage is collapsed and the upper body slumped slightly forward, so the chest looks flat and thin.' },
    { t: '까치발 뒤꿈치가 내려옴', why: '종아리 수축이 풀려 하체가 밋밋해 보입니다.', fix: '앞다리 뒤꿈치를 끝까지 들고 무릎을 반대 무릎 쪽으로 붙입니다.', en: 'The front leg heel is down flat on the floor (no tiptoe), so the calf is relaxed and the leg looks flat.' },
  ],
  bb_bdb: [
    { t: '팔이 어깨선 아래로 처짐', why: '등 윗부분과 이두가 작아 보입니다.', fix: '위팔을 어깨 높이 이상으로 들고 팔꿈치를 살짝 뒤로 당깁니다.', en: 'Seen from behind, the upper arms droop well below shoulder level (elbows low), so the back and biceps look small.' },
    { t: '고개를 숙임', why: '목 뒤 승모가 뭉쳐 보이고 등 윗선이 끊깁니다.', fix: '고개를 살짝 젖혀 정수리를 위로, 등 근육 결이 보이게.', en: 'The head is bowed forward and down (looking at the floor), seen from behind.' },
  ],
  bb_bls: [
    { t: '어깨가 올라감', why: '등 넓이 대신 승모만 보입니다.', fix: '어깨를 내리고 팔꿈치를 옆으로 밀며 광배를 펼칩니다.', en: 'Seen from behind, the shoulders are shrugged up to the ears (traps bunched) and the lats are not spread.' },
    { t: '팔꿈치가 뒤로 빠짐', why: '광배가 옆으로 펼쳐지지 않아 V 라인이 약합니다.', fix: '팔꿈치를 바깥·앞쪽으로 밀어 날개뼈를 벌립니다.', en: 'Seen from behind, the elbows are pulled back toward the spine so the back looks narrow instead of wide.' },
  ],
  bb_side_tri: [
    { t: '팔이 몸통 뒤로 숨어 삼두가 안 보임', why: '이 포즈의 주인공인 삼두가 사라집니다.', fix: '앞팔을 몸통 앞쪽으로 내밀고 팔꿈치를 완전히 펴서 고정합니다.', en: 'The front arm (the triceps arm) is held behind the torso so the triceps is hidden from the camera.' },
    { t: '가슴을 내림', why: '상체가 작아 보이고 복부가 나와 보입니다.', fix: '가슴을 들고 상체를 심사위원 쪽으로 살짝 비틉니다.', en: 'The chest is dropped and the upper back rounded forward, so the torso looks small and the belly sticks out.' },
  ],
  bb_abs: [
    { t: '고개를 숙여 복부를 내려다봄', why: '목이 사라지고 복근이 접혀 오히려 덜 보입니다.', fix: '시선은 정면, 복부만 크런치하듯 조입니다.', en: 'The head is bent forward looking down at the abs (chin on chest), face hidden.' },
    { t: '허벅지 힘을 뺌', why: '포즈 이름처럼 복근과 허벅지를 함께 봅니다.', fix: '한 다리를 앞으로 내밀어 대퇴사두를 끝까지 수축합니다.', en: 'Both legs are relaxed and soft (quadriceps not flexed, knees slightly bent), only the abs flexed.' },
  ],
  bb_mm: [
    { t: '고개가 너무 숙여짐', why: '얼굴이 가려지고 승모만 과하게 보입니다.', fix: '턱을 살짝만 당기고 시선은 심사위원석.', en: 'The head is bowed far down so the face is hidden and only the top of the head shows.' },
    { t: '복부가 풀려 배가 나옴', why: '몸통이 두꺼워 보이고 컨디션이 나빠 보입니다.', fix: '숨을 내쉬고 복부를 조인 채 상체를 수축합니다.', en: 'The abdomen is relaxed and bloated, the belly pushed out.' },
  ],
  cl_vacuum: [
    { t: '숨을 들이마신 채 배만 넣음', why: '흉곽이 커져 진공(배꼽이 척추 쪽으로 빨려 드는 모양)이 안 나옵니다.', fix: '숨을 끝까지 내쉰 뒤 숨을 멈추고 갈비뼈 아래를 끌어올립니다.', en: 'The chest is puffed up with a big inhaled breath and the stomach only slightly sucked in, no deep vacuum hollow under the ribs.' },
    { t: '어깨가 올라감', why: '목이 짧아지고 상체 실루엣이 둔해 보입니다.', fix: '팔은 머리 뒤에 두되 어깨는 아래로 누릅니다.', en: 'The shoulders are shrugged up toward the ears with the hands behind the head.' },
  ],
  mp_front: [
    { t: '허리 손에 힘을 줘 어깨가 올라감', why: '어깨 라인이 둥글게 무너지고 목이 짧아 보입니다.', fix: '손은 허리에 가볍게 얹고 어깨를 내린 채 광배만 살짝 펼칩니다.', en: 'The hand on the hip presses hard so that shoulder is hiked up toward the ear, shoulders uneven.' },
    { t: '표정이 굳음', why: '피지크는 무대 매너와 표정도 점수입니다.', fix: '자연스러운 미소, 시선은 심사위원석에서 객석으로 천천히.', en: 'The face is stiff and tense, frowning with a grimace, no smile.' },
  ],
  mp_side: [
    { t: '배가 나옴', why: '옆모습에서 허리 라인이 가장 먼저 보입니다.', fix: '숨을 내쉬고 복부를 납작하게 유지합니다.', en: 'Seen from the side, the belly is relaxed and pushed out.' },
    { t: '두 다리가 겹침', why: '다리 라인이 하나로 뭉쳐 보입니다.', fix: '앞다리를 반 발 앞으로, 무릎을 살짝 굽혀 두 다리를 분리합니다.', en: 'Both legs are pressed together and overlapping completely, feet side by side.' },
  ],
  mp_back: [
    { t: '고개를 숙임', why: '등 윗부분 실루엣이 끊깁니다.', fix: '정수리를 위로, 시선은 정면 벽.', en: 'Seen from behind, the head is bowed forward looking at the floor.' },
    { t: '어깨가 올라감', why: '등 넓이 대신 승모만 보입니다.', fix: '어깨를 내리고 광배를 옆으로 펼칩니다.', en: 'Seen from behind, the shoulders are shrugged up toward the ears.' },
  ],
  bk_front: [
    { t: '근육을 과하게 수축해 딱딱해 보임', why: '비키니는 부드러운 곡선과 균형을 봅니다.', fix: '근육은 70%만 긴장시키고 자세와 곡선을 우선합니다.', en: 'Every muscle is flexed hard like a bodybuilder (veins, striations, stiff body, clenched fists), instead of a soft graceful bikini pose.' },
    { t: '다리를 너무 넓게 벌림', why: '하체 라인이 짧아 보이고 품위가 떨어집니다.', fix: '앞발을 살짝 앞에 두고 무릎을 안쪽으로 모아 곡선을 만듭니다.', en: 'The legs are spread wide apart in a broad stance, feet far apart.' },
  ],
  bk_side: [
    { t: '허리를 과하게 꺾음', why: '부자연스럽고 허리에 무리가 갑니다. 심사에서도 과장으로 봅니다.', fix: '골반만 살짝 뒤로, 가슴을 들어 자연스러운 S 라인을 만듭니다.', en: 'The lower back is arched excessively (extreme hyperlordosis), hips pushed far back unnaturally.' },
    { t: '어깨가 올라감', why: '목선이 사라지고 긴장돼 보입니다.', fix: '어깨를 내리고 쇄골을 넓게 폅니다.', en: 'The shoulders are shrugged up toward the ears, neck looks short and tense.' },
  ],
  bk_back: [
    { t: '허리를 과하게 꺾어 엉덩이만 강조', why: '과장된 자세는 감점 대상입니다.', fix: '골반을 살짝만 기울이고 등과 하체 전체 균형을 보여 줍니다.', en: 'Seen from behind, the lower back is arched extremely with the hips pushed far back.' },
    { t: '고개를 숙임', why: '등 라인이 끊기고 자신감 없어 보입니다.', fix: '고개를 들고 머리카락을 앞으로 넘겨 등을 보여 줍니다.', en: 'Seen from behind, the head is bowed down looking at the floor.' },
  ],
  fg_front: [
    { t: '팔이 몸에 붙어 광배가 안 보임', why: '피규어는 상체 V 라인이 핵심입니다.', fix: '팔을 몸에서 20~30° 벌리고 광배를 펼칩니다.', en: 'The arms hang tight against the sides of the body, so the back width is not visible.' },
    { t: '배가 나옴', why: '허리 라인이 무너집니다.', fix: '숨을 내쉬고 복부를 납작하게.', en: 'The belly is relaxed and pushed out.' },
  ],
  fg_side: [
    { t: '엉덩이를 뒤로 뺌', why: '어색한 자세로 보이고 상하체 연결이 끊깁니다.', fix: '골반 중립, 둔근에 힘을 줘 라인을 단단하게.', en: 'Seen from the side, the hips are pushed far backward and the knees locked.' },
    { t: '상체가 앞으로 숙여짐', why: '가슴과 어깨 라인이 작아 보입니다.', fix: '가슴을 들고 어깨를 뒤로 펼칩니다.', en: 'Seen from the side, the upper body leans forward with rounded shoulders.' },
  ],
  fg_back: [
    { t: '고개를 숙임', why: '등 윗부분 라인이 끊깁니다.', fix: '고개를 들고 시선은 정면 벽.', en: 'Seen from behind, the head is bowed down.' },
    { t: '어깨가 올라감', why: '광배 대신 승모만 보입니다.', fix: '어깨를 내리고 팔을 20~30° 벌려 광배를 펼칩니다.', en: 'Seen from behind, the shoulders are shrugged up toward the ears.' },
  ],
  wl_front: [
    { t: '상체를 과하게 펼침', why: '웰니스는 하체 볼륨이 주인공입니다. 상체만 강조하면 균형이 깨집니다.', fix: '상체는 자연스럽게, 하체 수축과 골반 라인에 집중합니다.', en: 'The upper body is flared hard like a bodybuilder lat spread (lats wide, chest puffed), drawing attention away from the legs.' },
    { t: '다리를 모아 하체가 작아 보임', why: '하체 볼륨이 드러나지 않습니다.', fix: '한 발을 옆으로 내밀고 허벅지 바깥 라인을 보입니다.', en: 'The legs are pressed tightly together, feet touching, so the thighs look smaller.' },
  ],
  wl_side: [
    { t: '상체가 앞으로 숙여짐', why: '둔근 라인이 짧아 보입니다.', fix: '가슴을 들고 골반만 살짝 뒤로.', en: 'Seen from the side, the upper body leans forward, shoulders rounded.' },
    { t: '앞무릎이 너무 굽음', why: '하체 라인이 무너지고 불안정해 보입니다.', fix: '앞무릎은 살짝만 굽혀 허벅지와 종아리 라인을 이어 줍니다.', en: 'The front knee is bent deeply (about 45 degrees), the leg looks collapsed.' },
  ],
  wl_back: [
    { t: '허리만 꺾고 둔근을 안 씀', why: '둔근이 처져 보이고 허리 부담이 큽니다.', fix: '둔근을 먼저 조인 뒤 골반을 살짝 기울입니다.', en: 'Seen from behind, the lower back is arched hard but the glutes are relaxed and soft.' },
    { t: '고개를 숙임', why: '등 라인이 끊깁니다.', fix: '고개를 들고 시선은 정면.', en: 'Seen from behind, the head is bowed down.' },
  ],
  wp_front_relax: [
    { t: '주먹을 쥠', why: '여자 피지크 릴렉스는 편 손이 기본입니다. 주먹은 긴장돼 보입니다.', fix: '손가락을 모아 자연스럽게 펴고 손바닥은 허벅지 쪽.', en: 'Both hands are clenched into tight fists.' },
    { t: '배가 나옴', why: '허리 라인이 무너집니다.', fix: '숨을 내쉬고 복부를 납작하게.', en: 'The belly is relaxed and pushed out.' },
  ],
  wp_fdb: [
    { t: '손을 주먹으로 쥠', why: '여자 피지크 더블 바이셉스는 편 손이 규정입니다.', fix: '손가락을 모아 펴고 손바닥이 앞을 보게.', en: 'Both hands are clenched into tight fists instead of open hands.' },
    { t: '팔꿈치가 처짐', why: '이두와 어깨가 작아 보입니다.', fix: '위팔을 어깨 높이까지 올립니다.', en: 'The elbows drop well below shoulder height, upper arms angled down about 30 degrees.' },
  ],
  wp_side_chest: [
    { t: '가슴이 내려감', why: '상체 두께가 사라집니다.', fix: '숨을 들이마셔 흉곽을 키우고 가슴을 들어 올립니다.', en: 'The chest is dropped and the upper body slumped forward.' },
    { t: '까치발이 풀림', why: '종아리 수축이 풀립니다.', fix: '앞다리 뒤꿈치를 끝까지 듭니다.', en: 'The front heel is down flat on the floor (no tiptoe), calf relaxed.' },
  ],
  wp_bdb: [
    { t: '고개를 숙임', why: '등 윗부분 라인이 끊깁니다.', fix: '고개를 살짝 젖혀 정수리를 위로.', en: 'Seen from behind, the head is bowed down looking at the floor.' },
    { t: '팔이 어깨선 아래로 처짐', why: '등과 팔이 작아 보입니다.', fix: '위팔을 어깨 높이 이상으로.', en: 'Seen from behind, the upper arms droop well below shoulder level.' },
  ],
  wp_side_tri: [
    { t: '앞팔이 몸 뒤로 숨음', why: '삼두가 안 보입니다.', fix: '앞팔을 몸통 앞으로 내밀고 팔꿈치를 완전히 폅니다.', en: 'The front (triceps) arm is held behind the torso so the triceps is hidden.' },
    { t: '가슴을 내림', why: '상체가 작아 보입니다.', fix: '가슴을 들고 상체를 살짝 비틉니다.', en: 'The chest is dropped and the upper back rounded forward.' },
  ],
  wp_abs: [
    { t: '고개를 숙임', why: '목이 사라지고 복근이 접혀 덜 보입니다.', fix: '시선은 정면, 복부만 조입니다.', en: 'The head is bent forward looking down at the abs.' },
    { t: '허벅지 힘을 뺌', why: '복근과 허벅지를 함께 봅니다.', fix: '한 다리를 앞으로 내밀고 대퇴사두를 수축합니다.', en: 'Both legs are relaxed and soft, quadriceps not flexed.' },
  ],
};
export const misImg = (id, n) => `/posing/mis-${id}-${n}.webp`;
