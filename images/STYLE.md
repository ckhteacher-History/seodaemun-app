# 인물 일러스트 스타일 가이드

서대문형무소 웹앱의 인물 일러스트(`portrait`)를 같은 화풍으로 맞추기 위한 기준입니다.
이미지 도구: **ChatGPT 이미지 생성** (Canva AI도 가능). 만든 그림은 `images/` 폴더에 저장해요.

## 1. 화풍 기준

- **기법**: 사실적인 유화 초상. 붓 자국이 보이는 회화 느낌이에요. 사진처럼 매끈하지 않게 해요.
- **구도**: 가슴 위까지 오는 상반신, 화면 가운데, 거의 정면. 시선은 정면이나 살짝 옆을 봐요.
- **배경**: 흙빛 갈색, 올리브, 황토색이 얼룩지듯 섞인 붓질이에요. 무늬나 사물은 넣지 않아요.
- **빛**: 왼쪽 위에서 들어오는 부드러운 자연광. 따뜻한 피부 톤이에요.
- **분위기**: 차분하고 엄숙하며 단단한 표정. 웃는 얼굴은 피해요.
- **옷**: 그 인물의 시대와 신분에 맞게 입혀요. 한복은 흰 동정이 보이게 해요.
- **금지**: 글자, 서명, 액자, 화려한 장식, 만화풍, 과장된 표정. 고문이나 상처 표현도 넣지 않아요.
- **비율**: 정사각형(1:1). 대화 화면에서 원형으로 잘려 보이므로 얼굴이 가운데 오게 해요.

## 2. 공통 프롬프트 틀

`[인물 설명]` 자리만 바꿔서 씁니다.

```
Realistic oil painting portrait of [인물 설명].
Head-and-shoulders composition, centered, facing almost frontal.
Painterly style with visible brushstrokes, warm natural skin tones with soft light from the upper left,
background of loose mottled earthy browns, olive and ochre brushwork.
Traditional Korean memorial portrait painting style, serious and solemn mood, no text.
```

## 3. 인물별 [인물 설명]

| 장소 | 인물 | [인물 설명] | 파일 이름 |
|---|---|---|---|
| 전시관 | 한용운 | Korean Buddhist monk and independence activist Han Yong-un around 1919, a man in his forties with a shaved head, calm but piercing determined gaze, wearing a grey Buddhist monk robe with a white collar | hanyongun-ai.png |
| 중앙사 | 안창호 | Korean independence activist Ahn Chang-ho in the 1930s, a man in his fifties with short neatly cropped black hair and a trimmed mustache, calm, dignified and resolute expression, wearing a dark Western suit with a white shirt collar and tie | anchangho-ai.png |
| 12옥사 | 허위 | Korean righteous army general Heo Wi in 1908, a Joseon scholar in his fifties with a long grey beard, wearing a black horsehair gat hat and a white hanbok durumagi coat, stern and unyielding expression | heowi-ai.png |
| 11옥사 | 이영식 (가상) | a fictional 15-year-old Korean boy student in 1919, wearing a black high-collared school uniform and a student cap, nervous but brave expression, short hair | student-ai.png |
| 9옥사 | 김구 | Korean independence leader Kim Gu, a man in his sixties with short cropped grey hair and round black-framed glasses, wearing a dark traditional Korean durumagi coat, warm but firm expression | kimgu-ai.png |
| 사형장 | 강우규 | elderly Korean independence activist Kang Woo-gyu in 1919, a 65-year-old man with a long white beard, wearing a white hanbok with a white collar, serene and resolute expression | kangwoogyu-ai.png |
| 격벽장 | 손병희 | Korean religious leader Son Byong-hi in 1919, a man in his late fifties with short hair, a mustache and a small beard, wearing a dark traditional Korean coat, dignified and composed expression | sonbyeonghui-ai.png |
| 보너스 | 정현우 (가상) | a fictional 22-year-old Korean male university student in 1987, short black hair, wearing a plain white shirt under a dark jacket, calm and determined expression | democracy-ai.png |
| 여옥사 | 유관순 | Korean independence activist Yu Gwan-sun in 1919, a 17-year-old girl student with black hair tied back in a single low braid, wearing a white hanbok jeogori and black skirt, quiet but determined expression | yugwansun-ai.png |

## 4. 얼굴을 실제 인물과 닮게 만들려면

AI는 독립운동가들의 실제 얼굴을 잘 모르기 때문에, 글만으로 만들면 '그 시대 사람'처럼은 보여도 본인과 닮지 않을 수 있어요.
닮게 만들려면 **실제 사진을 참고 이미지로 함께 넣고** 이렇게 요청하세요.

```
Restyle this reference photo as a realistic oil painting portrait.
Keep the person's face, hairstyle and clothing exactly the same.
(이후 공통 프롬프트 틀의 2~5번째 줄)
```

- 참고 사진으로는 국가보훈부, 독립기념관 등 공공기관이 공개한 사진을 쓰는 게 좋아요.
- 수형기록표 사진은 수감 당시 모습이라 표정이 굳어 있어요. 일러스트로 바꿀 때 상처나 고통스러운 표현이 들어가지 않게 확인해 주세요.

## 5. ChatGPT용 한국어 프롬프트

한 대화방에서 순서대로 만들면 화풍이 잘 유지돼요. 처음에 기준 그림을 올리고 아래 [공통 화풍]을 먼저 보낸 뒤, 인물별 프롬프트를 하나씩 보내요.

[공통 화풍]
> 첨부한 그림의 화풍을 기억해 줘. 앞으로 만들 인물 초상화는 모두 이 화풍으로 그려 줘. 붓 자국이 보이는 사실적인 유화, 상반신 정면 구도, 흙빛 갈색·올리브·황토색이 얼룩지듯 섞인 배경, 왼쪽 위에서 들어오는 부드러운 빛, 엄숙하고 차분한 분위기. 정사각형(1:1)으로, 글자나 서명은 넣지 마.

| 파일 이름 | 프롬프트 |
|---|---|
| hanyongun-ai.png | 1919년 무렵의 한용운을 그려 줘. 40대 승려이자 독립운동가로, 머리를 삭발했고, 흰 동정이 달린 회색 승복을 입었어. 차분하지만 날카롭고 굽히지 않는 눈빛. |
| anchangho-ai.png | 1930년대의 도산 안창호를 그려 줘. 50대 남성으로, 짧게 정돈한 검은 머리에 콧수염이 있고, 어두운 양복에 흰 셔츠와 넥타이를 맸어. 온화하면서도 단단한 표정. |
| heowi-ai.png | 1908년의 의병장 허위를 그려 줘. 50대 선비로, 회색 수염을 길렀고, 검은 갓을 쓰고 흰 두루마기를 입었어. 엄하고 꺾이지 않는 표정. |
| student-ai.png | 1919년 3·1운동에 참여한 15살 남학생을 그려 줘. 실존 인물이 아닌 가상의 학생이야. 검은 차이나칼라 교복에 학생모를 썼고, 짧은 머리. 떨리지만 용기를 낸 표정. |
| kimgu-ai.png | 백범 김구를 그려 줘. 60대 남성으로, 짧게 깎은 희끗한 머리에 동그란 검은 뿔테 안경을 썼고, 어두운 두루마기를 입었어. 따뜻하지만 단호한 표정. |
| kangwoogyu-ai.png | 1919년의 독립운동가 강우규를 그려 줘. 65세 노인으로, 길고 흰 수염이 있고, 흰 동정이 달린 흰 한복을 입었어. 평온하면서도 결연한 표정. |
| sonbyeonghui-ai.png | 1919년의 손병희를 그려 줘. 천도교 지도자인 50대 후반 남성으로, 짧은 머리에 콧수염과 짧은 턱수염이 있고, 어두운 한복 두루마기를 입었어. 위엄 있고 침착한 표정. |
| democracy-ai.png | 1987년의 대학생을 그려 줘. 실존 인물이 아닌 가상의 22살 남자 대학생이야. 짧은 검은 머리에 흰 셔츠와 어두운 재킷을 입었어. 차분하지만 단단한 표정. |
| yugwansun-ai.png | 1919년의 유관순을 그려 줘. 17살 이화학당 여학생으로, 검은 머리를 뒤로 한 갈래로 땋았고, 흰 저고리에 검은 치마를 입었어. 조용하지만 단호한 표정. |

## 6. 기록

- 2026-12-04: 기준 그림(사용자 제공 유화 초상)을 바탕으로 화풍 정리. 안창호 시험 생성 결과, 화풍은 기준과 비슷함. 얼굴은 실제 인물과 닮지 않아 4번 방식 권장.
