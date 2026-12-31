/** Common ways English given names are written in Korean. Conventions vary; the learner can always type their own. */
const RAW = `adam 애덤|alan 앨런|alex 알렉스|alexander 알렉산더|alice 앨리스|amanda 어맨다|amy 에이미|andrea 안드레아|andrew 앤드루|andy 앤디|angela 앤절라|anna 안나|anne 앤|anthony 앤서니|ashley 애슐리|barbara 바버라|ben 벤|benjamin 벤저민|beth 베스|bill 빌|bob 밥|brandon 브랜던|brian 브라이언|carlos 카를로스|carol 캐럴|caroline 캐럴라인|charles 찰스|charlie 찰리|charlotte 샬럿|chloe 클로이|chris 크리스|christian 크리스천|christina 크리스티나|christine 크리스틴|christopher 크리스토퍼|claire 클레어|dan 댄|daniel 대니얼|dave 데이브|david 데이비드|diana 다이애나|dylan 딜런|ed 에드|edward 에드워드|elena 엘레나|elizabeth 엘리자베스|ella 엘라|ellen 엘런|emily 에밀리|emma 에마|eric 에릭|erin 에린|ethan 이선|eva 에바|evan 에번|frank 프랭크|gabriel 게이브리얼|george 조지|grace 그레이스|greg 그레그|hannah 해나|harry 해리|helen 헬렌|henry 헨리|ian 이언|isaac 아이작|isabella 이저벨라|ivan 이반|jack 잭|jackson 잭슨|jacob 제이컵|jake 제이크|james 제임스|jane 제인|jason 제이슨|jay 제이|jeff 제프|jen 젠|jennifer 제니퍼|jenny 제니|jeremy 제러미|jess 제스|jessica 제시카|jim 짐|joe 조|john 존|jon 존|jonathan 조너선|jordan 조던|jose 호세|joseph 조지프|josh 조시|joshua 조슈아|juan 후안|julia 줄리아|julie 줄리|justin 저스틴|karen 캐런|kate 케이트|katherine 캐서린|katie 케이티|kelly 켈리|ken 켄|kevin 케빈|kim 킴|kyle 카일|laura 로라|lauren 로런|leah 리아|leo 리오|liam 리엄|lily 릴리|linda 린다|lisa 리사|louis 루이스|lucas 루커스|lucy 루시|luke 루크|marcus 마커스|margaret 마거릿|maria 마리아|mark 마크|martin 마틴|mary 메리|matt 맷|matthew 매슈|max 맥스|maya 마야|megan 메건|melissa 멀리사|mia 미아|michael 마이클|michelle 미셸|mike 마이크|mohamed 모하메드|molly 몰리|nancy 낸시|natalie 내털리|natasha 나타샤|nathan 네이선|neil 닐|nick 닉|nicole 니콜|nina 니나|noah 노아|nora 노라|oliver 올리버|olivia 올리비아|omar 오마르|oscar 오스카|pat 팻|patricia 퍼트리샤|patrick 패트릭|paul 폴|peter 피터|phil 필|philip 필립|priya 프리야|rachel 레이철|ramsey 램지|raj 라지|rebecca 리베카|richard 리처드|rob 롭|robert 로버트|ron 론|rose 로즈|ruth 루스|ryan 라이언|sam 샘|samantha 서맨사|samuel 새뮤얼|sandra 샌드라|sara 사라|sarah 세라|scott 스콧|sean 숀|simon 사이먼|sofia 소피아|sophia 소피아|sophie 소피|stephanie 스테퍼니|stephen 스티븐|steve 스티브|steven 스티븐|susan 수전|taylor 테일러|theo 시오|thomas 토머스|tim 팀|tina 티나|tom 톰|tony 토니|tyler 타일러|vanessa 버네사|victor 빅터|victoria 빅토리아|will 윌|william 윌리엄|yasmin 야스민|zoe 조이`;
const CAST_NAMES: Record<string, string> = { 지우: 'Jiwoo', 서연: 'Seoyeon', 도윤: 'Doyun', 민호: 'Minho' };
export const nameLabel = (name: string) => Object.hasOwn(CAST_NAMES, name) ? CAST_NAMES[name] : name;
const NAMES = new Map(RAW.split('|').map((p) => p.split(' ') as [string, string]));
for (const [ko, en] of Object.entries(CAST_NAMES)) NAMES.set(en.toLowerCase(), ko);
for (const spelling of ['ji-u', 'ji-woo', 'jiu']) NAMES.set(spelling, '지우');
export const nameInHangul = (name: string): string | null => NAMES.get(name.trim().toLowerCase()) ?? null;
// Built-in spellings only. The audio build never reads a learner profile.
export const courseNames = () => [...new Set(NAMES.values())];

/** A transcription service may drop an unfamiliar name entirely. */
export const missingName = (line: string) =>
  /^(?!안녕하세요$)(?:안녕하세요)?(?:저는|전|제이름은|이름은|저)*(?:이에요|예요|에요|입니다|이라고해요|라고해요|이라고합니다|라고합니다|요)?$/u.test(line.normalize('NFC').replace(/[^\p{L}]/gu, ''));

export const validName = (value: string) => {
  const name = value.trim().normalize('NFC');
  return /\p{L}/u.test(name) && !/[ㄱ-ㅣ{}○]/u.test(name) && !/^(?:저는|제 이름은|이름은|입니다|이에요|예요|안녕하세요)$/.test(name);
};
