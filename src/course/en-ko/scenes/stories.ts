/** Part four: telling people things, and thinking out loud. */
import type { Item, Scene } from '../../../core/types.ts';
import { aside, get, hear, L, line, make, note, read, reply, say, trap } from '../write.ts';

const PAST = '.*(았|었|였|했|갔|왔|봤|샀|잤|마셨|만났|먹었|쉬었|놀았|배웠|탔|썼|들었|걸었|만들었|찍었|읽었)(어요|습니다)';

export const scenes: Scene[] = [
  {
    id: 'yesterday', part: 'stories', title: 'What did you do yesterday?', face: '어제 뭐 했어요?', can: 'Say what you did', topics: ['people', 'home'],
    steps: [
      aside('Monday morning. Doyun is making coffee, and looks like someone with time to talk.'),
      hear('yesterday.1', 'did-q', L('doyun', '어제 뭐 했어요?', 'What did you do yesterday?'), 'You know 뭐 해요?. What’s different about this one?', ['He’s asking about yesterday', 'He’s asking about tomorrow', 'He’s asking about your job'],
        note('했어요', ['해요 is do, 했어요 is did. That ㅆ tucked under the syllable is the sound of the past in Korean. Listen for it: 가요 → 갔어요, 먹어요 → 먹었어요, 마셔요 → 마셨어요.', '어제 is yesterday.'])),
      reply('yesterday.2', 'did', 'You met a friend. 친구 friend, 만나요 meet.', say([['친구를 만났어요.', 'I met a friend.'], ['친구 만났어요.', 'I met a friend.']],
        ['(어제)? (저는)? (카페에서|집에서|식당에서|강남에서|홍대에서|공원에서)? (한국|제)? 친구(를|들을|들|랑|하고)? (만났어요|만났습니다|놀았어요|봤어요)'],
        [trap('(어제)? (저는)? 친구(를)? (만나요|만나)', 'understandable', '어제 already tells him when, so he’ll follow. The verb wants to be in the past too: 만났어요.', '친구를 만났어요.'),
          trap('.*친구에 만났어요', 'understandable', 'In Korean you meet someone directly, with 를: 친구를 만났어요.', '친구를 만났어요.')], { pieces: ['친구를', '만났어요'] }),
        note('Making the past', ['Take the 요-form you already know. Put ㅆ under it and add 어요. 가요 → 갔어요. 봐요 → 봤어요. 먹어요 → 먹었어요. 해요 → 했어요. 마셔요 → 마셨어요.', '친구를 만났어요 is “I met a friend”. The friend takes 를 because you did the meeting to them, so to speak.'], [['영화 봤어요.', 'I saw a movie.'], ['집에서 쉬었어요.', 'I rested at home.']])),
      hear('yesterday.3', 'where-did', L('doyun', '오, 어디에서 만났어요?', 'Oh, where did you meet?'), 'What’s his next question?', ['Where you met', 'Who you met', 'When you met']),
      reply('yesterday.4', 'at-past', 'At a café.', say([['카페에서 만났어요.', 'We met at a café.'], ['카페에서요.', 'At a café.']],
        ['(우리)? (집|회사|학교|동네|근처)? (앞|근처)? .*(카페|커피숍|커피집)에서 (친구를)? (만났어요|요|봤어요|만났습니다)'],
        [trap('.*카페에 (친구를)? (만났어요|요)', 'understandable', '에 points to a place. Meeting happens in it, so 카페에서.', '카페에서 만났어요.')], { pieces: ['카페에서', '만났어요'] }),
        note('카페에 갔어요, 카페에서 만났어요', 'Going to: 에. Doing something there: 에서. Same café, different job for the café.')),
      hear('yesterday.5', 'did', L('doyun', '저는 집에서 하루 종일 잤어요.', 'I slept at home all day.'), '하루 종일 is “all day long”. How was Doyun’s Sunday?', ['He slept all day', 'He cleaned all day', 'He worked all day']),
      reply('yesterday.6', 'did-q', 'Ask what he ate, just to keep things going. 먹다.', say([['뭐 먹었어요?', 'What did you eat?']],
        ['(그럼|그래서|어제)? (저녁에|점심에|저녁은|점심은|저녁|점심)? 뭐(를)? (먹었어요|드셨어요)', '(밥은|밥)? (먹었어요|드셨어요)'],
        [trap('뭐 먹어요', 'understandable', 'That asks about now. For yesterday: 먹었어요?', '뭐 먹었어요?')], { pieces: ['뭐', '먹었어요'] })),
      hear('yesterday.7', 'did', L('doyun', '라면이요. 세 번이요.', 'Ramyeon. Three times.'), 'What did he have?', ['Ramyeon, three times', 'Three kinds of ramyeon', 'Nothing until three']),
      aside('Later, a colleague shows you her diary app.'),
      read('yesterday.8', 'did', 'message', L('seoyeon', '토요일에 엄마하고 시장에 갔어요. 과일을 많이 샀어요.', 'On Saturday I went to the market with my mom. We bought lots of fruit.'), 'What did Seoyeon do?', ['Went to the market with her mother', 'Went to the market alone', 'Sold fruit at the market'],
        note('하고, 이랑 / 랑', 'Both mean “with” or “and”. 엄마하고, 친구랑, 동생이랑. 랑 is the chattier one.')),
    ],
    media: ['alone', 'reply'],
  },
  {
    id: 'how-was', part: 'stories', title: 'How was it?', face: '어땠어요?', can: 'Say how something was, and why', topics: ['people', 'food', 'interests'],
    steps: [
      aside('You’re back from a few days in Busan. Jiwoo wants the whole story. It is her hometown, after all.'),
      hear('how-was.1', 'how-q', L('jiwoo', '부산 여행 어땠어요?', 'How was your trip to Busan?'), 'What does she want to hear about?', ['What the trip was like', 'When you’re going', 'How you got there'],
        note('어땠어요?', '어때요? is “how is it?” and 어땠어요? is “how was it?” There’s that ㅆ again.')),
      reply('how-was.2', 'was', 'It was really good. Tell her.', say([['정말 좋았어요.', 'It was really good.'], ['너무 재미있었어요!', 'It was so much fun!']],
        ['(정말|진짜|너무|아주|네)* (부산은|여행은|부산이|여행이)? (정말|진짜|너무|아주)* (좋았어요|재미있었어요|재밌었어요|즐거웠어요|행복했어요|최고였어요|멋있었어요|아름다웠어요|예뻤어요)'],
        [trap('.*(좋아요|재미있어요|재밌어요)', 'understandable', 'She’ll follow. The trip is over, so: 좋았어요, 재미있었어요.', '정말 좋았어요.'),
          trap('.*좋았어', 'register', 'Add 요.', '정말 좋았어요.')], { pieces: ['정말', '좋았어요'] }),
        note('Describing words are verbs', ['There’s no separate “was”. 좋다 is “to be good”, so it goes into the past by itself: 좋아요 → 좋았어요.', '재미있었어요 fun, 맛있었어요 tasty, 예뻤어요 pretty, 추웠어요 cold, 힘들었어요 tiring. 너무 and 정말 both mean “really”.'])),
      hear('how-was.3', 'did-q', L('jiwoo', '뭐가 제일 좋았어요?', 'What did you like best?'), '제일 is “the most”. What does she ask?', ['What you liked best', 'What you ate first', 'What you didn’t like']),
      reply('how-was.4', 'best', 'The sea. 바다.', say([['바다가 제일 좋았어요.', 'I liked the sea best.'], ['바다요!', 'The sea!']],
        ['(저는)? 바다(가|는)? (제일|정말|진짜|가장|너무)? (좋았어요|예뻤어요|아름다웠어요|멋있었어요|요)'],
        [trap('바다를 (제일)? 좋았어요', 'understandable', '좋았어요 describes the sea, so the sea takes 가: 바다가 좋았어요.', '바다가 제일 좋았어요.')], { pieces: ['바다가', '제일', '좋았어요'] })),
      hear('how-was.5', 'because', L('jiwoo', '저도 바다 때문에 부산을 좋아해요. 날씨는 어땠어요?', 'The sea’s why I love Busan too. How was the weather?'), 'What’s her question?', ['How the weather was', 'How the food was', 'Whether you swam']),
      reply('how-was.6', 'but', 'Cold, but nice. 추워요 cold.', say([['추웠지만 좋았어요.', 'It was cold, but nice.'], ['좀 추웠어요. 그런데 좋았어요.', 'It was a bit cold. But it was nice.']],
        ['(날씨는|날씨가)? (좀|조금|많이|너무|정말)? (추웠지만|추웠는데|추웠어요 (그런데|근데|하지만|그렇지만)) (정말|진짜|아주|그래도|너무)? (좋았어요|괜찮았어요|재미있었어요|예뻤어요|재밌었어요)', '(날씨는|날씨가)? (좀|조금|많이|너무)? 추웠어요'],
        [trap('.*추었(어요|지만).*', 'understandable', '춥다 is one of the verbs whose ㅂ melts: 추워요, 추웠어요.', '추웠지만 좋았어요.')], { pieces: ['추웠지만', '좋았어요'] }),
        note('But', '-지만 fastens “but” onto the verb: 추웠지만. Or stop, and start again with 그런데 (in speech, 근데). Both are fine, and the second gives you time to think.', [['비쌌지만 맛있었어요.', 'It was expensive, but delicious.']])),
      hear('how-was.7', 'because', L('jiwoo', '그럼 바다에 안 들어갔어요?', 'So you didn’t go in the sea?'), 'What is she guessing?', ['That you didn’t go in the water', 'That you didn’t see the sea', 'That you didn’t like the sea']),
      reply('how-was.8', 'because', 'You didn’t, because it was cold.', say([['네, 추워서 안 들어갔어요.', 'Right, it was cold so I didn’t go in.'], ['너무 추워서 못 들어갔어요.', 'It was too cold, so I couldn’t.']],
        ['(네|아니요)? (너무|좀|날씨가)? (너무|좀)? 추워서 (바다에)? (안|못) (들어갔어요|갔어요|했어요)', '(네)? (너무)? (추워서요|추웠어요)', '(네)? (바다에)? (안|못) 들어갔어요 (너무)? 추웠어요'],
        [trap('.*추웠어서.*', 'understandable', 'In front of -서 the verb stays out of the past: 추워서. The last verb carries the time for both.', '추워서 안 들어갔어요.')], { pieces: ['추워서', '안', '들어갔어요'] }),
        note('…서, because', ['-아서 / -어서 links a reason to what followed: 추워서 안 들어갔어요, “it was cold, so I didn’t go in”. The reason comes first.', 'Notice the 네. She asked “you didn’t, did you?” and you’re agreeing with her. Korean says yes to the question as it was put.'])),
      line(L('jiwoo', '하하, 저도 겨울에는 못 들어가요.', 'Ha, I can’t go in during winter either.')),
    ],
    outside: 'You can now have an actual conversation: a question, a story, a reason. A language exchange for half an hour would hold no surprises you couldn’t ask about.',
    media: ['island', 'reply'],
  },
  {
    id: 'think', part: 'stories', title: 'I see it a little differently', face: '저는 좀 다르게 생각해요.', can: 'Give your opinion, agree and gently disagree', topics: ['people', 'interests', 'ideas'],
    steps: [
      aside('Late, over tea. The conversation has drifted from movies to something bigger.'),
      line(L('doyun', '요즘 사람들은 다 너무 바쁜 것 같아요.', 'I feel like everyone’s too busy these days.')),
      hear('think.1', 'opinion-q', L('doyun', '어떻게 생각해요?', 'What do you think?'), 'He turns to you. What does he want?', ['Your opinion', 'Your advice about work', 'Another cup of tea'],
        note('어떻게 생각해요?', '어떻게 is how, 생각해요 is think. English asks “what do you think”, Korean asks how.')),
      reply('think.2', 'agree', 'You think so too.', say([['저도 그렇게 생각해요.', 'I think so too.'], ['맞아요.', 'That’s true.']],
        ['(네|음)? (맞아요|그래요)? (저도)? (그렇게 생각해요|그런 것 같아요|동의해요|같은 생각이에요)', '(네)? (맞아요|그런 것 같아요|그렇죠|그러게요)', '저도요'],
        [], { pieces: ['저도', '그렇게', '생각해요'] }),
        note('맞아요', '“That’s right.” Koreans say it constantly while listening. It keeps the other person going. 그러게요 is close to “I know, right?”')),
      line(L('seoyeon', '음, 저는 바쁜 게 좋은 것 같아요.', 'Hmm, I think being busy is a good thing.')),
      reply('think.3', 'differ', 'You don’t quite agree with Seoyeon. Say so warmly.', say([['글쎄요, 저는 좀 다르게 생각해요.', 'Well, I see it a little differently.'], ['음, 저는 잘 모르겠어요.', 'Hmm, I’m not so sure.']],
        ['(음|글쎄요|아)* (저는|제 생각은)? (좀|조금)? (다르게 생각해요|생각이 달라요|다른 것 같아요|달라요|다른 생각이에요)', '(음|글쎄요)* (저는)? (잘 모르겠어요|그렇게 생각하지 않아요|그렇게 생각 안 해요|안 그런 것 같아요)', '글쎄요'],
        [trap('(아니에요|아니요|틀렸어요|틀려요).*', 'understandable', 'She’d understand, and it’s blunt: closer to “no, you’re wrong”. 글쎄요, 저는 좀 다르게 생각해요 leaves room for both of you.', '글쎄요, 저는 좀 다르게 생각해요.')], { pieces: ['글쎄요', '저는', '좀', '다르게', '생각해요'] }),
        note('글쎄요', '“Well…”, with doubt in it. It tells people a different view is coming and gives them time to be curious. 좀, “a little”, softens it further.')),
      hear('think.4', 'why-q', L('seoyeon', '그래요? 왜 그렇게 생각해요?', 'Yeah? What makes you think so?'), 'What’s she asking for?', ['Your reason', 'An apology', 'A different topic']),
      reply('think.5', 'because', 'Give a reason. Something small and true is best. 쉬는 시간 is time to rest, 필요하다 to be needed.', say([['쉬는 시간도 필요한 것 같아요.', 'I think we need time to rest, too.'], ['너무 바쁘면 친구를 못 만나니까요.', 'Because if you’re too busy, you can’t see your friends.'], ['너무 바쁘면 피곤해요.', 'If you’re too busy, you get tired.']],
        ['.+(것 같아요|거 같아요)', '.+(니까요|서요|때문이에요|거든요|잖아요)', '.+(으)?면 .+요', '(왜냐하면)? .+(필요해요|중요해요|좋아요|피곤해요|힘들어요|행복해요|못 .+요|안 .+요)', '.+(고 싶어요|해야 돼요|해야 해요|생각해요)'],
        [], { pieces: ['쉬는', '시간도', '필요한', '것', '같아요'] }),
        note('…것 같아요', ['Literally “it seems”, and it’s how Koreans offer an opinion without planting a flag. 좋은 것 같아요, I think it’s good. 필요한 것 같아요, I think it’s needed.', 'With describing words: 좋다 → 좋은 것 같아요, 바쁘다 → 바쁜 것 같아요. With 있다 and actions: 있는, 하는.', 'Short reasons can end in -니까요, “because…”, with nothing after it.'], [['재미있는 것 같아요.', 'I think it’s interesting.']])),
      hear('think.6', 'agree', L('seoyeon', '음, 그 말도 맞네요.', 'Hmm, there’s something in that.'), 'How does Seoyeon take it?', ['She sees your point', 'She’s offended', 'She didn’t hear you']),
      reply('think.7', 'opinion-q', 'Bring Doyun back in. Ask what he thinks.', say([['도윤 씨는 어떻게 생각해요?', 'What do you think, Doyun?'], ['도윤 씨는요?', 'And you, Doyun?']],
        ['도윤 씨(는|도)? (어떻게 생각해요|어떻게 생각하세요|어때요|생각은 어때요|요)'],
        [trap('당신은 .+', 'understandable', 'Use his name: 도윤 씨는 어떻게 생각해요?', '도윤 씨는 어떻게 생각해요?'), trap('도윤 씨(는)? 뭐 생각해요|도윤 씨(는)? 무엇을 생각해요', 'understandable', 'That asks what’s on his mind this second. For his opinion, 어떻게.', '도윤 씨는 어떻게 생각해요?')], { pieces: ['도윤', '씨는', '어떻게', '생각해요'] })),
      line(L('doyun', '저는 지금 졸린 것 같아요.', 'I think I’m sleepy.')),
    ],
    outside: 'Disagreeing kindly, in someone else’s language, is a real conversation. If you’ve been waiting to feel ready for a meetup, this was most of it.',
    media: ['long'],
  },
];

export const items: Item[] = [
  {
    id: 'did-q', scene: 'yesterday', can: 'Ask what someone did', form: '뭐 했어요?', topics: ['people'],
    get: [
      get('did-q.g1', L('seoyeon', '주말 잘 보냈어요?', 'Did you have a good weekend?'), 'What’s she asking about?', ['Your weekend', 'Your journey', 'Your health']),
      get('did-q.g2', L('minho', '점심 뭐 먹었어요?', 'What did you have for lunch?'), 'What does he want to know?', ['What you ate at lunch', 'Where you’ll have lunch', 'If you want lunch']),
    ],
    make: [make('did-q.m1', 'It’s Monday. Ask Jiwoo what she did on the weekend. 주말에.', say([['주말에 뭐 했어요?', 'What did you do on the weekend?']], ['(지우 씨)? (지우 씨는)? 주말(에|은)? (뭐 했어요|잘 보냈어요|뭐 하셨어요|어땠어요|재미있었어요)'], [trap('.*주말에 뭐 해요', 'understandable', 'That’s about weekends in general, or the next one. For the last one: 했어요?', '주말에 뭐 했어요?')]))],
  },
  {
    id: 'did', scene: 'yesterday', can: 'Say what you did', form: '-았어요 / -었어요', topics: ['home', 'people'],
    get: [
      get('did.g1', L('jiwoo', '어제 친구랑 콘서트에 갔어요.', 'I went to a concert with a friend yesterday.'), 'What did Jiwoo do?', ['Went to a concert with a friend', 'Went to a concert alone', 'Played in a concert']),
      get('did.g2', L('minho', '아침에 일찍 일어났어요. 그리고 운동했어요.', 'I got up early this morning. And I exercised.'), 'How did Minho start the day?', ['Early, with some exercise', 'Late, with breakfast', 'With a meeting']),
      get('did.g3', L('doyun', '지갑을 집에 두고 왔어요.', 'I left my wallet at home.'), 'What’s Doyun’s problem?', ['His wallet is at home', 'He lost his keys', 'He’s locked out']),
    ],
    make: [
      make('did.m1', 'You saw a movie. 영화를 보다.', say([['영화 봤어요.', 'I saw a movie.'], ['영화를 봤어요.', 'I saw a movie.']], ['(어제|저는|주말에)? (친구랑|혼자|집에서)? 영화(를)? (봤어요|봤습니다)'], [trap('.*영화(를)? 봐요', 'understandable', 'He’ll follow. It’s done, so 봤어요.', '영화 봤어요.')]), L('minho', '주말에 뭐 했어요?', 'What did you do on the weekend?')),
      make('did.m2', 'You cooked at home. 요리하다.', say([['집에서 요리했어요.', 'I cooked at home.']], ['(어제|저는)? (집에서)? (요리(를)? 했어요|요리했어요|저녁(을)? 만들었어요|음식을 만들었어요)'], [trap('.*집에 요리(를)? ?했어요', 'understandable', 'Cooking happens there, so 집에서.', '집에서 요리했어요.')]), L('seoyeon', '어제 뭐 했어요?', 'What did you do yesterday?')),
      make('did.m3', 'Say something you really did yesterday.', say([['집에서 쉬었어요.', 'I rested at home.'], ['친구를 만났어요.', 'I met a friend.'], ['일했어요.', 'I worked.']], [PAST], [trap('.+(가요|해요|봐요|먹어요|만나요|쉬어요|일해요)', 'understandable', 'Clear from the context. Yesterday’s verbs carry ㅆ: 갔어요, 했어요, 먹었어요.', '집에서 쉬었어요.')]), L('doyun', '어제 뭐 했어요?', 'What did you do yesterday?')),
    ],
  },
  {
    id: 'where-did', scene: 'yesterday', can: 'Follow questions about the past', form: '어디에서 / 누구랑 … -았어요?',
    get: [
      get('where-did.g1', L('seoyeon', '누구랑 갔어요?', 'Who did you go with?'), 'You mention a trip. What does she ask?', ['Who went with you', 'Where you went', 'How long you went for']),
      get('where-did.g2', L('minho', '한국에 언제 왔어요?', 'When did you come to Korea?'), 'What does he ask?', ['When you came to Korea', 'Why you came to Korea', 'How long you’re staying']),
    ],
    make: [],
  },
  {
    id: 'at-past', scene: 'yesterday', can: 'Say where something happened', form: '…에서 -았어요', topics: ['travel'],
    get: [get('at-past.g1', L('jiwoo', '우리는 학교에서 만났어요.', 'We met at school.'), 'Where did Jiwoo and her friend meet?', ['At school', 'At work', 'On a trip'])],
    make: [make('at-past.m1', 'You learned Korean at home. 배우다.', say([['집에서 배웠어요.', 'I learned at home.']], ['(저는)? (한국어(를)?)? 집에서 (한국어(를)?)? (혼자)? (배웠어요|공부했어요|배우고 있어요|공부하고 있어요)'], [trap('.*집에 (배웠어요|공부했어요)', 'understandable', 'Learning happens there: 집에서.', '집에서 배웠어요.')]), L('seoyeon', '한국어 어디에서 배웠어요?', 'Where did you learn Korean?'))],
  },
  {
    id: 'how-q', scene: 'how-was', can: 'Ask how it was', form: '어땠어요?', topics: ['people'],
    get: [get('how-q.g1', L('minho', '오늘 하루 어땠어요?', 'How was your day?'), 'What does he ask about?', ['Your day', 'Your plans', 'Your family'])],
    make: [make('how-q.m1', 'Seoyeon has just seen a movie. Ask how it was.', say([['영화 어땠어요?', 'How was the movie?']], ['(서연 씨)? (영화(는)?)? (어땠어요|재미있었어요|재밌었어요|좋았어요|어떠셨어요)'], [trap('영화 어때요', 'understandable', 'Works for a movie in general, or an invitation to see one. She’s been, so 어땠어요?', '영화 어땠어요?')]))],
  },
  {
    id: 'was', scene: 'how-was', can: 'Describe how something was', form: '좋았어요, 재미있었어요', topics: ['interests', 'food'],
    get: [
      get('was.g1', L('seoyeon', '음식은 맛있었는데 좀 비쌌어요.', 'The food was good but a bit expensive.'), 'What did she think of the restaurant?', ['Good, but pricey', 'Cheap and good', 'Expensive and bad']),
      get('was.g2', L('doyun', '생각보다 어려웠어요.', 'It was harder than I expected.'), 'How did Doyun find it?', ['Harder than he expected', 'Easier than he expected', 'Exactly as he expected']),
    ],
    make: [
      make('was.m1', 'The meal was delicious. 맛있다.', say([['정말 맛있었어요.', 'It was really delicious.']], ['(네|와)? (정말|진짜|너무|아주)* (맛있었어요|좋았어요|맛있었습니다)', '(네)? 잘 먹었습니다'], [trap('.*맛있어요', 'understandable', 'Fine while you’re eating. Afterwards, 맛있었어요.', '정말 맛있었어요.')]), L('minho', '음식 어땠어요?', 'How was the food?')),
      make('was.m2', 'It was tiring but fun. 힘들다, 재미있다.', say([['힘들었지만 재미있었어요.', 'It was tiring, but fun.']], ['(좀|조금|많이|정말)? (힘들었지만|힘들었는데|힘들었어요 (그런데|근데|하지만)) (정말|진짜|너무|그래도)? (재미있었어요|재밌었어요|좋았어요|즐거웠어요)']), L('jiwoo', '등산 어땠어요?', 'How was the hike?')),
    ],
  },
  {
    id: 'best', scene: 'how-was', can: 'Say what was best', form: '…이/가 제일 좋았어요', topics: ['travel', 'interests'],
    get: [get('best.g1', L('seoyeon', '저는 봄이 제일 좋아요. 꽃이 많아서요.', 'I like spring best. Because there are so many flowers.'), 'Which season does she like, and why?', ['Spring, for the flowers', 'Autumn, for the leaves', 'Spring, for the weather'])],
    make: [make('best.m1', 'At the market you loved the food. 음식.', say([['음식이 제일 좋았어요.', 'I liked the food best.']], ['(저는)? (시장)? 음식(이|은)? (제일|가장|정말)? (좋았어요|맛있었어요|요|이요)'], [trap('.*음식을 (제일)? 좋았어요', 'understandable', '좋다 describes the food, so 음식이.', '음식이 제일 좋았어요.')]), L('jiwoo', '뭐가 제일 좋았어요?', 'What did you like best?'))],
  },
  {
    id: 'but', scene: 'how-was', can: 'Say “but”', form: '-지만 / 그런데',
    get: [get('but.g1', L('minho', '작지만 아주 좋은 집이에요.', 'It’s small, but it’s a very good house.'), 'What does he think of the house?', ['Small, but good', 'Big and good', 'Good, but far away'])],
    make: [make('but.m1', 'Korean is hard but interesting. 어렵다, 재미있다.', say([['어렵지만 재미있어요.', 'It’s hard, but it’s interesting.']], ['(한국어는)? (좀|조금|정말)? (어렵지만|어려운데|어려워요 (그런데|근데|하지만)) (정말|진짜|아주|너무)? (재미있어요|재밌어요|좋아요)'], [trap('.*어려워지만.*', 'understandable', '-지만 goes straight onto the dictionary stem: 어렵지만.', '어렵지만 재미있어요.')]), L('minho', '한국어 어때요?', 'How’s Korean going?'))],
  },
  {
    id: 'because', scene: 'how-was', can: 'Give a reason', form: '-아서 / -어서', topics: ['people'],
    get: [
      get('because.g1', L('doyun', '길이 막혀서 늦었어요. 미안해요.', 'I’m late because of the traffic. Sorry.'), 'Why is Doyun late?', ['Traffic', 'He overslept', 'He got lost']),
      get('because.g2', L('seoyeon', '너무 피곤해서 일찍 잤어요.', 'I was so tired I went to bed early.'), 'Why didn’t she reply last night?', ['She went to bed early', 'Her phone died', 'She was out']),
    ],
    make: [
      make('because.m1', 'You didn’t come because you were busy. 바쁘다.', say([['바빠서 못 갔어요.', 'I was busy, so I couldn’t go.']], ['(미안해요|죄송해요)? (어제)? (너무|좀)? 바빠서 (못|안) (갔어요|왔어요)', '(미안해요|죄송해요)? (너무|좀)? (바빠서요|바빴어요)'], [trap('.*바빴어서.*', 'understandable', '-서 keeps the first verb out of the past: 바빠서.', '바빠서 못 갔어요.')]), L('jiwoo', '어제 왜 안 왔어요?', 'Why didn’t you come yesterday?')),
      make('because.m2', 'You like it because it’s quiet. 조용하다.', say([['조용해서 좋아요.', 'I like it because it’s quiet.']], ['(여기는|이 카페는)? (아주|정말)? 조용해서 (이 카페를|여기를)? (좋아요|좋아해요|자주 와요|요)', '(아주)? 조용하니까요']), L('doyun', '왜 이 카페를 좋아해요?', 'Why do you like this café?')),
    ],
  },
  {
    id: 'opinion-q', scene: 'think', can: 'Ask what someone thinks', form: '어떻게 생각해요?', topics: ['ideas', 'people'],
    get: [get('opinion-q.g1', L('minho', '이 디자인 어떤 것 같아요?', 'What do you think of this design?'), 'What does he want from you?', ['Your view of the design', 'A new design', 'The name of the designer'])],
    make: [make('opinion-q.m1', 'Ask Jiwoo what she thinks of the movie.', say([['이 영화 어떻게 생각해요?', 'What do you think of this movie?']], ['(지우 씨는)? (이)? 영화(를|에 대해|에 대해서|는)? (어떻게 생각해요|어떻게 생각하세요|어떤 것 같아요|어땠어요|어때요)', '(지우 씨는)? 어떻게 생각해요'], [trap('.*뭐 생각해요', 'understandable', 'For an opinion, Korean asks how: 어떻게 생각해요?', '어떻게 생각해요?')]))],
  },
  {
    id: 'agree', scene: 'think', can: 'Agree', form: '맞아요 / 저도 그렇게 생각해요', topics: ['ideas'],
    get: [get('agree.g1', L('jiwoo', '맞아요, 맞아요. 저도 그런 것 같아요.', 'Yes, exactly. I feel that way too.'), 'Whose side is Jiwoo on?', ['Yours', 'The other side', 'She’s undecided'])],
    make: [make('agree.m1', 'You couldn’t agree more.', say([['맞아요.', 'That’s right.'], ['저도 그렇게 생각해요.', 'I think so too.']], ['(네)? (정말|진짜)? (맞아요|그래요|그렇죠|그러게요|그런 것 같아요)+', '(네|맞아요)? 저도 (그렇게 생각해요|그런 것 같아요|요)']), L('seoyeon', '여행은 사람을 바꾸는 것 같아요.', 'I think travel changes people.'))],
  },
  {
    id: 'differ', scene: 'think', can: 'Disagree gently', form: '저는 좀 다르게 생각해요', topics: ['ideas'],
    get: [get('differ.g1', L('minho', '글쎄요. 저는 잘 모르겠어요.', 'Well… I’m not so sure.'), 'What does he think of your idea?', ['He has doubts', 'He loves it', 'He didn’t understand it'])],
    make: [make('differ.m1', 'You think differently. Say so kindly.', say([['글쎄요, 저는 좀 다르게 생각해요.', 'Well, I see it a little differently.']], ['(음|글쎄요|아)* (저는|제 생각은)? (좀|조금)? (다르게 생각해요|생각이 달라요|다른 것 같아요|달라요)', '(음|글쎄요)* (저는)? (잘 모르겠어요|그렇게 생각하지 않아요|안 그런 것 같아요)', '글쎄요'], [trap('(아니에요|아니요|틀렸어요|틀려요).*', 'understandable', 'Blunt: “no, that’s wrong”. 글쎄요 opens the door instead.', '글쎄요, 저는 좀 다르게 생각해요.')]), L('doyun', '돈이 많으면 행복한 것 같아요.', 'I think you’re happy if you have a lot of money.'))],
  },
  {
    id: 'why-q', scene: 'think', can: 'Hear someone ask why', form: '왜 …?', topics: ['ideas'],
    get: [
      get('why-q.g1', L('jiwoo', '왜 한국어를 배워요?', 'Why are you learning Korean?'), 'What does she want to know?', ['Your reason for learning Korean', 'How long you’ve been learning', 'Where you’re learning']),
      get('why-q.g2', L('doyun', '왜요? 무슨 일이에요?', 'Why? What is it?'), 'You say “wait!”. What does he say?', ['Why, what’s happened?', 'Okay, I’ll wait', 'Sorry, I can’t']),
    ],
    make: [make('why-q.m1', 'She says she’s moving to Jeju. Ask why.', say([['왜요?', 'Why?'], ['왜 제주도에 가요?', 'Why are you going to Jeju?']], ['(진짜요|정말요|와)? 왜(요| 제주도(에|로) (가요|이사 가요|이사해요)| 이사(를)? (가요|해요))'], [trap('왜', 'register', 'Among friends. Otherwise 왜요?', '왜요?')]), L('seoyeon', '저 제주도로 이사 가요.', 'I’m moving to Jeju.'))],
  },
];
