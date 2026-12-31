/** Part one: first words with someone. */
import type { Item, Scene } from '../../../core/types.ts';
import { aside, get, hear, L, line, make, nameReply, note, read, reply, say, trap } from '../write.ts';

export const scenes: Scene[] = [
  {
    id: 'hello', part: 'first', title: 'Someone says hello', face: '안녕하세요!', can: 'Greet someone and say who you are', topics: ['people'],
    steps: [
      aside('At dinner, the woman beside you smiles.'),
      hear('hello.1', 'hello', L('jiwoo', '안녕하세요!', 'Hello!'), 'What just happened?', ['She said hello', 'She asked your name', 'She said goodbye'],
        note('안녕하세요', ['The everyday hello, at any time of day, to anyone you’d be polite with. It literally asks whether you are at peace, but nobody hears it as a question. You answer with the same word.', 'Among close friends it shrinks to 안녕.'])),
      reply('hello.2', 'hello', 'Say hello back with the same word.', say([['안녕하세요.', 'Hello.']],
        ['안녕하세요 (반가워요|반갑습니다|만나서 반가워요|만나서 반갑습니다)', '안녕하십니까'],
        [trap('안녕', 'register', '안녕 is what you’d say to a close friend or a child. With someone new, use the full 안녕하세요.', '안녕하세요.'),
          trap('안녕히 (가세요|계세요)', 'wrong', 'That one says goodbye. Hello is 안녕하세요.', '안녕하세요.')], { pieces: ['안녕', '하세요'] })),
      hear('hello.3', 'im', L('jiwoo', '저는 지우예요.', 'I’m Jiwoo.'), 'What did she tell you?', ['Her name', 'Where she’s from', 'That she’s hungry'],
        note('저는 … 이에요 / 예요', ['저는 means “as for me”. Then the name, then a little ending that means “am”. The ending comes last, as verbs always do in Korean.', 'After a consonant it’s 이에요. After a vowel it’s 예요. 지우 ends in a vowel, so 지우예요. Ben ends in a consonant, so 벤이에요.'],
          [['저는 벤이에요.', 'I’m Ben.'], ['저는 마야예요.', 'I’m Maya.']])),
      hear('hello.4', 'name-q', L('jiwoo', '이름이 뭐예요?', 'What’s your name?'), 'Now she’s asking you something. What is it?', ['Your name', 'How you are', 'Whether you’re Korean'],
        note('이름이 뭐예요?', '이름 is name and 뭐 is what. It’s friendly and direct, good between people of a similar age. Someone being more careful might say 성함이 어떻게 되세요? It asks the same thing.')),
      reply('hello.5', 'im', 'Tell her who you are.', nameReply),
      hear('hello.6', 'nice', L('jiwoo', '만나서 반가워요.', 'Nice to meet you.'), 'How does she feel about that?', ['Pleased to meet you', 'Sorry, she didn’t catch it', 'She has to go']),
      reply('hello.7', 'nice', 'Say you’re glad too.', say([['저도 반가워요.', 'Nice to meet you too.'], ['만나서 반가워요.', 'Nice to meet you.']],
        ['(저도)? (만나서)? (반가워요|반갑습니다)', '저도요'],
        [trap('(저도)? (만나서)? 반가워', 'register', 'Warm, and casual. Add 요 with someone new.', '저도 반가워요.')]),
        note('저도', '도 means “too”. It takes the place of 는, so 저는 becomes 저도. On its own, 저도요 is a handy “me too”.')),
      aside('An older man introduces himself. Listen for the hello you know.'),
      line(L('minho', '안녕하세요. 저는 민호라고 합니다.', 'Hello. My name is Minho.')),
      hear('hello.8', 'name-q', L('minho', '성함이 어떻게 되세요?', 'May I ask your name?'), 'You may not know every word. What would he want to know?', ['Your name', 'Your age', 'What you’d like to drink'],
        note('성함이 어떻게 되세요?', '성함 is the respectful word for someone else’s name. You’d ask this of someone older, or a customer. Your own name is always 이름, never 성함.')),
      reply('hello.9', 'im', 'Answer him.', nameReply),
      line(L('minho', '네, 반갑습니다. 많이 드세요!', 'Good to meet you. Help yourself, eat plenty!')),
    ],
    outside: 'The next time you walk into a Korean restaurant or shop, 안녕하세요 is all you need. You don’t have to follow it with anything.',
    media: ['kitchen'],
  },
  {
    id: 'from', part: 'first', title: 'Where you’re from, what you do', face: '어디에서 왔어요?', can: 'Say where you’re from and what you do, and ask back', topics: ['people', 'travel', 'work'],
    steps: [
      aside('Dinner goes on. Jiwoo is curious about you.'),
      hear('from.1', 'where-from', L('jiwoo', '어디에서 왔어요?', 'Where are you from?'), 'What would she like to know?', ['Where you came from', 'When you arrived', 'Where you’re going'],
        note('어디에서 왔어요?', '어디 is where, 에서 is from, and 왔어요 is came. You’ll also hear 어디서 오셨어요?, which is the same question with a little more respect towards you.')),
      reply('from.2', 'from', 'Tell her where you’re from. Any country or city will do.', say([['미국에서 왔어요.', 'I’m from the US.'], ['영국에서 왔어요.', 'I’m from the UK.'], ['캐나다에서 왔어요.', 'I’m from Canada.'], ['호주에서 왔어요.', 'I’m from Australia.']],
        ['.+에서 (왔어요|왔습니다|살아요)', '.+ (사람이에요|사람입니다)', '.+(이요|요)?에서요'],
        [trap('(.*[^에])에 왔어요', 'understandable', 'She’ll work it out. 에 points towards a place and 에서 points away from it, so this sounds like “I came to…”. For “from”, use 에서.', '미국에서 왔어요.'),
          trap('.+에서 (왔어|살아)', 'register', 'Right idea, casual ending. Add 요.', '미국에서 왔어요.')], { pieces: ['미국', '에서', '왔어요'] }),
        note('에서', ['Put 에서 after a place to mean “from” it. The same little word marks the place where something happens. Context keeps them apart.', 'Countries: 미국 US, 영국 UK, 캐나다 Canada, 호주 Australia, 인도 India, 독일 Germany, 프랑스 France, 브라질 Brazil, 아일랜드 Ireland, 뉴질랜드 New Zealand.'], [['런던에서 왔어요.', 'I’m from London.']])),
      reply('from.3', 'and-you', 'Ask her the same thing back. The short way is her name with 씨, then 는요?', say([['지우 씨는요?', 'And you, Jiwoo?'], ['지우 씨는 어디에서 왔어요?', 'Where are you from, Jiwoo?']],
        ['지우 (씨)? (는|은)요', '(지우 (씨)? 는)? (어디에서|어디서) (왔어요|오셨어요)', '지우 씨도요'],
        [trap('당신은요|당신은 (어디에서|어디서) (왔어요|오셨어요)', 'understandable', 'She’d understand, but 당신 is rarely used to someone’s face. It can sound cold or like a quarrel between spouses. Korean uses the person’s name with 씨 instead.', '지우 씨는요?'),
          trap('너는(요)?', 'register', '너 is only for close friends or children. Use her name with 씨.', '지우 씨는요?')]),
        note('No “you” needed', 'Korean rarely says “you”. People use a name with 씨, a title, or nothing at all. “Name + 는요?” (or 은요? after a consonant) turns any question back round.', [['도윤 씨는요?', 'And you, Doyun?']])),
      hear('from.4', 'from', L('jiwoo', '저는 부산에서 왔어요.', 'I’m from Busan.'), 'What did you learn?', ['She’s from Busan', 'She’s going to Busan', 'She lives in Seoul']),
      hear('from.5', 'job-q', L('jiwoo', '무슨 일 하세요?', 'What do you do?'), '일 is work. What’s she asking?', ['What you do', 'What’s wrong', 'What you’re doing tonight'],
        note('무슨 일 하세요?', 'Literally “what kind of work do you do?” Run together, it sounds like 무슨닐. The 세 is respect for the person being asked, which is why you leave it out of your answer.')),
      reply('from.6', 'job', 'Tell her. A simple “I’m a …” is enough.', say([['저는 개발자예요.', 'I’m a developer.'], ['저는 학생이에요.', 'I’m a student.'], ['저는 디자이너예요.', 'I’m a designer.'], ['회사에 다녀요.', 'I work at a company.']],
        ['.+(이에요|예요|입니다)', '.+(에서|에) (일해요|다녀요|일합니다|다닙니다)', '(회사|학교|대학교|대학원|병원|은행) 다녀요', '(지금은|요즘)? 일 안 해요', '.+ 일(을)? 해요', '.+ 가르쳐요'],
        [trap('.*하세요', 'wrong', 'The 세 in her question honors you. Talking about yourself, drop it: 해요.', '저는 디자인 일을 해요.')], { pieces: ['저는', '개발자', '예요'] }),
        note('Saying what you do', '회사원 office worker, 선생님 teacher, 간호사 nurse, 요리사 cook, 작가 writer, 엔지니어 engineer, 디자이너 designer, 대학생 university student. Or simply 일 안 해요, I’m not working.', [['저는 간호사예요.', 'I’m a nurse.'], ['병원에서 일해요.', 'I work at a hospital.']])),
      line(L('jiwoo', '와, 멋있어요!', 'Oh, that’s cool!')),
      aside('Someone passes a phone around. It’s a profile for the group chat.'),
      read('from.7', 'from', 'message', L('doyun', '김도윤 · 대구에서 왔어요. 요리사예요.', 'Kim Doyun. From Daegu. I’m a cook.'), 'Who is Doyun?', ['A cook from Daegu', 'A teacher from Daegu', 'A cook who lives in Busan']),
    ],
    media: ['firsttime'],
  },
  {
    id: 'again', part: 'first', title: 'When you don’t catch it', face: '다시 한번 말씀해 주세요.', can: 'Ask someone to repeat, slow down or explain', topics: ['people'],
    steps: [
      aside('Someone at the table says something quickly. It’s gone before you’ve found the first word. This is the most useful moment to practice.'),
      line(L('doyun', '혹시 못 드시는 음식 있으세요?', 'Is there any food you can’t eat?')),
      reply('again.1', 'pardon', 'Get him to say it again.', say([['다시 한번 말씀해 주세요.', 'Please say that again.'], ['네?', 'Sorry?'], ['죄송해요, 못 들었어요.', 'Sorry, I didn’t catch that.']],
        ['(죄송해요|죄송합니다|죄송하지만|미안해요)? (다시|한번 더|다시 한번|한번만 더|다시 한번만) (말씀해 주세요|말해 주세요|말씀해 주시겠어요|얘기해 주세요)', '네', '예', '(죄송해요|미안해요|죄송합니다)? (잘)? 못 들었어요', '(죄송해요|죄송합니다)? 뭐라고요', '뭐라고 하셨어요'],
        [trap('(다시|다시 한번) (말해|말해 줘|말해 봐)', 'register', 'That’s for close friends. To someone new, 말씀해 주세요.', '다시 한번 말씀해 주세요.'), trap('뭐|뭐요', 'register', 'It works, but it can land as “What?!”. 네? with a rising voice is softer.', '네?')], { pieces: ['다시', '한번', '말씀해', '주세요'] }),
        note('다시 한번 말씀해 주세요', ['다시 again, 한번 once, 말씀해 주세요 please say. 말씀 is the respectful word for what someone else says.', 'The quickest repair of all is just 네? with your voice going up. Everybody uses it.'])),
      line(L('doyun', '아, 못 드시는 음식 있으세요?', 'Ah. Is there any food you can’t eat?')),
      reply('again.2', 'slow', 'Better, still quick. Ask him to go slowly.', say([['천천히 말씀해 주세요.', 'Please speak slowly.'], ['조금 천천히 말씀해 주세요.', 'A little slower, please.']],
        ['(죄송하지만|죄송해요|미안해요)? (조금만|조금|좀)? (더)? 천천히 (좀)? (말씀해 주세요|말해 주세요|말씀해 주시겠어요|얘기해 주세요|해 주세요|부탁해요|부탁드려요|부탁드립니다|요)'],
        [trap('천천히 (말해|말해 줘)', 'register', 'Friendly-casual. 말씀해 주세요 keeps it polite.', '천천히 말씀해 주세요.')]),
        note('천천히', 'Slowly. You’ll meet it again at the table: 천천히 드세요, “take your time eating”.')),
      hear('again.3', 'pardon', L('doyun', '못, 드시는, 음식. 못 먹는 음식이요.', 'Food… you… can’t eat. Food you can’t have.'), '음식 is food, 못 is can’t. What’s he checking?', ['Whether there’s anything you can’t eat', 'Whether you’ve eaten yet', 'Whether you can cook']),
      reply('again.4', 'none', 'Tell him no, there’s nothing.', say([['없어요. 다 잘 먹어요.', 'No. I eat everything.'], ['아니요, 없어요.', 'No, there isn’t.']],
        ['(아니요|아뇨)? 없어요', '(아니요|아뇨)? (없어요)? (저는)? (다|아무거나|뭐든지) (잘)? 먹어요', '(아니요|아뇨)? 없습니다', '(아니요)? 괜찮아요'],
        [trap('.*(드세요|드셔요)', 'wrong', '드시다 lifts someone else up. For yourself, it’s plain 먹어요.', '다 잘 먹어요.'), trap('네', 'offtopic', 'That tells him there is something. If there isn’t: 아니요, 없어요.', '아니요, 없어요.')])),
      line(L('doyun', '다행이네요! 이거 전이에요. 드셔 보세요.', 'Great! This is jeon. Try some.')),
      reply('again.5', 'mean', 'You don’t know the word 전. Ask what it means.', say([['전이 뭐예요?', 'What’s jeon?'], ['무슨 뜻이에요?', 'What does that mean?']],
        ['(전이|전은|그게|그건|이게|이건)? (뭐예요|뭐지요|뭐죠|무엇이에요|뭡니까)', '(전이|전은|그게|그건)? (무슨 뜻이에요|무슨 뜻이죠|무슨 말이에요)'],
        [trap('(전이)? 뭐야', 'register', 'Among friends, yes. Here, 뭐예요?', '전이 뭐예요?')]),
        note('무슨 뜻이에요?', '뜻 is meaning. Use 무슨 뜻이에요? for a word, and N이/가 뭐예요? for a thing.')),
      hear('again.6', 'mean', L('doyun', '한국 팬케이크예요. 맛있어요!', 'It’s a Korean pancake. It’s delicious!'), 'So what’s 전?', ['A savory Korean pancake', 'A kind of soup', 'A side dish of radish']),
      aside('You’d like to thank the cook but can’t think of “delicious”. Someone who speaks English is nearby.'),
      reply('again.7', 'how-say', 'Point at your phone, where you’ve typed “delicious”. Ask how to say it in Korean.', say([['이거 한국어로 뭐예요?', 'What’s this in Korean?'], ['한국어로 어떻게 말해요?', 'How do you say it in Korean?']],
        ['(이거|이건|이게|딜리셔스(가|는)?|“?delicious”?(는|가)?)? (한국어로|한국말로) (뭐예요|뭐라고 해요|어떻게 말해요|어떻게 해요|어떻게 얘기해요|뭐라고 말해요)']),
        note('한국어로', '(으)로 is “by way of”. 한국어로 is “in Korean”, 영어로 is “in English”. The same ending gives you 카드로, by card.')),
      line(L('jiwoo', '“맛있어요”라고 해요.', 'You say “masisseoyo”.')),
    ],
    outside: 'Next time you miss something in any language, notice how often people simply say “Sorry?”. 네? does the same job.',
    media: ['firsttime'],
  },
];

export const items: Item[] = [
  {
    id: 'hello', scene: 'hello', can: 'Greet someone', form: '안녕하세요',
    get: [
      get('hello.g1', L('staffA', '어서 오세요. 안녕하세요!', 'Welcome. Hello!'), 'You walk into a shop. What did you hear?', ['A welcome and a hello', 'A price', 'A goodbye']),
      get('hello.g2', L('seoyeon', '안녕히 가세요!', 'Goodbye!'), 'You’re leaving. What did she say?', ['Goodbye', 'Hello', 'Thank you']),
      get('hello.g3', L('doyun', '안녕! 오랜만이야.', 'Hi! It’s been a while.'), 'Doyun is talking to an old friend. What’s going on?', ['He’s greeting someone he hasn’t seen in a while', 'He’s leaving', 'He’s introducing himself']),
    ],
    make: [
      make('hello.m1', 'You get into an elevator with a neighbor. Say hello.', say([['안녕하세요.', 'Hello.']], [], [trap('안녕', 'register', 'With a neighbor, the full 안녕하세요.', '안녕하세요.')])),
      make('hello.m2', 'You’re leaving a shop and the owner is staying. Say goodbye.', say([['안녕히 계세요.', 'Goodbye (to someone staying).']], ['수고하세요', '감사합니다', '안녕히 계세요 감사합니다', '감사합니다 안녕히 계세요'],
        [trap('안녕히 가세요', 'understandable', '가세요 sends someone on their way. You’re the one leaving, so wish them well staying: 안녕히 계세요.', '안녕히 계세요.')])),
    ],
  },
  {
    id: 'im', scene: 'hello', can: 'Say who you are', form: '저는 …이에요 / 예요',
    get: [
      { ...get('im.name', L('you', '저는 마야예요.', 'I’m Maya.'), 'Which name did you hear?', ['Maya', 'Jiwoo']), starter: true },
      get('im.g1', L('seoyeon', '저는 서연이에요. 지우 친구예요.', 'I’m Seoyeon. I’m Jiwoo’s friend.'), 'Who is she?', ['Seoyeon, a friend of Jiwoo’s', 'Jiwoo, a friend of Seoyeon’s', 'Jiwoo’s sister']),
      get('im.g2', L('minho', '저는 민호예요. 지우 오빠예요.', 'I’m Minho. I’m Jiwoo’s older brother.'), 'Who is he?', ['Jiwoo’s older brother', 'Jiwoo’s teacher', 'Jiwoo’s neighbor']),
    ],
    make: [
      make('im.m1', 'First day somewhere new. Introduce yourself.', nameReply),
      make('im.m2', 'Someone calls about an apartment. Say who’s speaking.', nameReply, L('passerB', '여보세요? 누구세요?', 'Hello? Who’s calling?')),
    ],
  },
  {
    id: 'name-q', scene: 'hello', can: 'Ask someone’s name', form: '이름이 뭐예요?',
    get: [
      get('name-q.g1', L('staffA', '성함이 어떻게 되세요?', 'May I have your name?'), 'You’re booking a table. What do they need?', ['Your name', 'Your phone number', 'The time']),
      get('name-q.g2', L('seoyeon', '강아지 이름이 뭐예요?', 'What’s your dog’s name?'), 'She’s looking at your dog. What does she ask?', ['The dog’s name', 'The dog’s age', 'If it bites']),
    ],
    make: [
      make('name-q.m1', 'You’re chatting with someone your age. Ask their name.', say([['이름이 뭐예요?', 'What’s your name?']], ['(혹시)? (이름이|성함이) (뭐예요|어떻게 되세요|어떻게 돼요|뭐죠)', '(혹시)? 이름 (뭐예요|좀 알려 주세요)'], [trap('이름이 뭐야', 'register', 'That’s for children and close friends. 뭐예요? here.', '이름이 뭐예요?')])),
      make('name-q.m2', 'A friend has a new cat. Ask what it’s called.', say([['고양이 이름이 뭐예요?', 'What’s the cat’s name?']], ['(고양이|고양이는|이 고양이|얘)? 이름이 뭐예요'], [trap('(고양이)? 성함이 .+', 'understandable', '성함 is for people you’re being respectful to. The cat might enjoy it, but 이름 is enough.', '고양이 이름이 뭐예요?')])),
    ],
  },
  {
    id: 'nice', scene: 'hello', can: 'Say you’re glad to meet someone', form: '만나서 반가워요',
    get: [get('nice.g1', L('minho', '만나서 반갑습니다.', 'Pleased to meet you.'), 'A colleague shakes your hand. What does he say?', ['Pleased to meet you', 'Good to see you again', 'Thank you for coming'])],
    make: [
      make('nice.m1', 'Someone has just told you their name. Say it’s nice to meet them.', say([['만나서 반가워요.', 'Nice to meet you.']], ['(만나서|저도 만나서|저도)? (반가워요|반갑습니다)'])),
      make('nice.m2', 'Say “me too”.', say([['저도요.', 'Me too.']], ['저도 (반가워요|반갑습니다|그래요)', '저도'], [trap('나도', 'register', 'With friends, 나도. Here, 저도요.', '저도요.')]), L('seoyeon', '만나서 정말 반가워요!', 'It’s so nice to meet you!')),
    ],
  },
  {
    id: 'where-from', scene: 'from', can: 'Ask where someone is from', form: '어디에서 왔어요?', topics: ['travel'],
    get: [
      get('where-from.g1', L('staffB', '손님, 어디서 오셨어요?', 'Where are you from?'), 'The taxi driver looks in the mirror. What’s he asking?', ['Where you’re from', 'Where you’re going', 'When you arrived']),
      get('where-from.g2', L('seoyeon', '도윤 씨는 어디 사람이에요?', 'Where’s Doyun from?'), 'What does she want to know?', ['Where Doyun is from', 'Where Doyun is now', 'Who Doyun is']),
    ],
    make: [
      make('where-from.m1', 'You meet another traveller. Ask where they’re from.', say([['어디에서 왔어요?', 'Where are you from?']], ['(혹시)? (어디에서|어디서) (왔어요|오셨어요|왔습니까)', '어디 사람이에요'], [trap('어디에 (왔어요|가요)', 'understandable', 'Close. 에 asks “to where”. For “from”, 어디에서.', '어디에서 왔어요?')])),
    ],
  },
  {
    id: 'from', scene: 'from', can: 'Say where you’re from', form: '…에서 왔어요', topics: ['travel'],
    get: [
      get('from.g1', L('minho', '제 친구는 캐나다에서 왔어요.', 'My friend is from Canada.'), 'Who’s from Canada?', ['His friend', 'He is', 'His teacher']),
      get('from.g2', L('doyun', '저는 대구에서 왔어요. 지금은 서울에 살아요.', 'I’m from Daegu. I live in Seoul now.'), 'Where does Doyun live now?', ['Seoul', 'Daegu', 'Busan']),
    ],
    make: [
      make('from.m1', 'Tell the taxi driver where you’re from.', say([['미국에서 왔어요.', 'I’m from the US.'], ['영국에서 왔어요.', 'I’m from the UK.']], ['.+에서 (왔어요|왔습니다)', '.+ 사람이에요', '.+이요'], [trap('(.*[^에])에 왔어요', 'understandable', '에 points to a place, 에서 comes from it.', '미국에서 왔어요.')]), L('staffB', '어디서 오셨어요?', 'Where are you from?')),
      make('from.m2', 'Your friend Doyun is from Daegu. Say so.', say([['도윤 씨는 대구에서 왔어요.', 'Doyun is from Daegu.']], ['(도윤 씨는|도윤은|도윤이는|제 친구는|제 친구 도윤 씨는)? 대구에서 (왔어요|왔습니다)', '(도윤 씨는)? 대구 사람이에요'], [trap('.*대구에 왔어요', 'understandable', 'That says he came to Daegu. From Daegu is 대구에서.', '대구에서 왔어요.')])),
    ],
  },
  {
    id: 'and-you', scene: 'from', can: 'Turn a question back', form: '…은요? / 는요?',
    get: [get('and-you.g1', L('jiwoo', '저는 커피 마실 거예요. 도윤 씨는요?', 'I’m going to have coffee. And you, Doyun?'), 'What’s she asking Doyun?', ['What he’ll have', 'Where he’s going', 'Whether he made the coffee'])],
    make: [
      make('and-you.m1', 'Tell him you’re well, then ask about him.', say([['잘 지내요. 도윤 씨는요?', 'I’m well. And you, Doyun?']], ['(네)? (잘 지내요|좋아요|괜찮아요|잘 지냈어요|잘 지내고 있어요)? 도윤 씨(는|도)요', '(네)? (잘 지내요|좋아요|괜찮아요|잘 지냈어요) 도윤 씨는 (어때요|어떻게 지내요|잘 지냈어요|잘 지내요)'], [trap('.*당신은요', 'understandable', 'He’d follow, but 당신 sounds odd face to face. Use his name: 도윤 씨는요?', '잘 지내요. 도윤 씨는요?')]), L('doyun', '요즘 어떻게 지내요?', 'How are you doing these days?')),
      make('and-you.m2', 'You’ve said what you do. Ask Seoyeon about herself.', say([['서연 씨는요?', 'And you, Seoyeon?']], ['서연 씨는 (요|무슨 일 하세요|무슨 일 해요)'], [trap('당신은요', 'understandable', 'Use her name with 씨. 당신 can sound cold.', '서연 씨는요?')])),
    ],
  },
  {
    id: 'job-q', scene: 'from', can: 'Understand “what do you do?”', form: '무슨 일 하세요?', topics: ['work'],
    get: [
      get('job-q.g1', L('minho', '무슨 일 하세요?', 'What do you do?'), 'He’s making conversation. About what?', ['Your work', 'Your weekend', 'Your trip']),
      get('job-q.g2', L('seoyeon', '도윤 씨는 어디에서 일해요?', 'Where does Doyun work?'), 'What does she want to know?', ['Where Doyun works', 'Where Doyun lives', 'When Doyun finishes']),
    ],
    make: [make('job-q.m1', 'Ask Minho what he does. He’s a little older, so be polite.', say([['무슨 일 하세요?', 'What do you do?']], ['(혹시|민호 씨는)? (무슨 일(을)?|어떤 일(을)?) (하세요|해요|하십니까)', '직업이 (뭐예요|어떻게 되세요)']))],
  },
  {
    id: 'job', scene: 'from', can: 'Say what you do', form: '저는 …이에요 / …에서 일해요', topics: ['work'],
    get: [
      get('job.g1', L('seoyeon', '저는 병원에서 일해요. 간호사예요.', 'I work at a hospital. I’m a nurse.'), 'What does Seoyeon do?', ['She’s a nurse', 'She’s a doctor', 'She’s a student']),
      get('job.g2', L('minho', '회사에 다녀요. 요즘 좀 바빠요.', 'I work at a company. It’s a bit busy these days.'), 'How is work for him?', ['Rather busy', 'Rather quiet', 'He’s looking for a job']),
    ],
    make: [
      make('job.m1', 'Seoyeon asks what you do. Tell her.', say([['저는 디자이너예요.', 'I’m a designer.'], ['회사에 다녀요.', 'I work at a company.']], ['.+(이에요|예요|입니다)', '.+(에서|에) (일해요|다녀요|일합니다|다닙니다)', '.+ 다녀요', '일 안 해요', '.+ 일(을)? 해요'], [trap('.*하세요', 'wrong', 'For yourself, 해요. The 세 is for the other person.', '디자인 일을 해요.')]), L('seoyeon', '무슨 일 하세요?', 'What do you do?')),
      make('job.m2', 'Doyun is a cook. Tell someone.', say([['도윤 씨는 요리사예요.', 'Doyun is a cook.']], ['(도윤 씨는|제 친구는|도윤은)? (요리사예요|요리사입니다|셰프예요)', '(도윤 씨는)? (식당에서 일해요|요리해요)'])),
    ],
  },
  {
    id: 'pardon', scene: 'again', can: 'Ask someone to repeat', form: '다시 한번 말씀해 주세요',
    get: [get('pardon.g1', L('staffB', '죄송합니다, 못 들었어요. 뭐라고 하셨어요?', 'Sorry, I didn’t hear. What did you say?'), 'Now it’s his turn to miss something. What does he want?', ['For you to say it again', 'For you to wait', 'For you to pay'])],
    make: [
      make('pardon.m1', 'The announcement in the shop was far too quick. Ask the assistant to repeat it.', say([['다시 한번 말씀해 주세요.', 'Please say that again.'], ['죄송해요, 못 들었어요.', 'Sorry, I didn’t catch that.']], ['(죄송해요|죄송합니다|죄송하지만|미안해요)? (다시|한번 더|다시 한번|한번만 더) (말씀해 주세요|말해 주세요|말씀해 주시겠어요)', '네', '(죄송해요|미안해요|죄송합니다)? (잘)? 못 들었어요', '뭐라고 하셨어요', '뭐라고요']), L('staffA', '적립이나 현금영수증 필요하세요?', 'Would you like loyalty points or a cash receipt?')),
      make('pardon.m2', 'The line crackles. You heard nothing.', say([['네? 잘 안 들려요.', 'Sorry? I can’t hear you well.'], ['다시 한번 말씀해 주세요.', 'Please say that again.']], ['(네)? (죄송해요|죄송합니다)? (잘)? (안 들려요|안 들립니다|못 들었어요)', '(죄송해요|죄송합니다)? (다시|한번 더|다시 한번) (말씀해 주세요|말해 주세요)', '네', '여보세요']), L('minho', '여보세요? 저기, 내일…', 'Hello? Um, tomorrow…')),
    ],
  },
  {
    id: 'slow', scene: 'again', can: 'Ask someone to slow down', form: '천천히 말씀해 주세요',
    get: [get('slow.g1', L('staffA', '천천히 고르세요.', 'Take your time choosing.'), 'You’re looking at the menu. What does she say?', ['Take your time', 'Please hurry', 'We’re closing'])],
    make: [make('slow.m1', 'You’re asking for directions and the answer comes at full speed.', say([['조금 천천히 말씀해 주세요.', 'A little slower, please.']], ['(죄송하지만|죄송해요)? (조금만|조금|좀)? (더)? 천천히 (좀)? (말씀해 주세요|말해 주세요|말씀해 주시겠어요|요)']), L('passerA', '저기 횡단보도 건너서 쭉 가시다가 편의점 옆이에요.', 'Cross over there, keep going straight, and it’s beside the convenience store.'))],
  },
  {
    id: 'none', scene: 'again', can: 'Say there’s nothing', form: '없어요',
    get: [get('none.g1', L('seoyeon', '아니요, 못 먹는 거 없어요.', 'No, there’s nothing I can’t eat.'), 'What should you cook for her?', ['Anything', 'Nothing spicy', 'No meat'])],
    make: [make('none.m1', 'He’s asking about questions. You have none.', say([['아니요, 없어요.', 'No, none.']], ['(아니요|아뇨)? (질문)? (없어요|없습니다|괜찮아요)']), L('minho', '질문 있으세요?', 'Do you have any questions?'))],
  },
  {
    id: 'mean', scene: 'again', can: 'Ask what a word means', form: '무슨 뜻이에요?',
    get: [get('mean.g1', L('jiwoo', '“대박”이 무슨 뜻이에요?', 'What does “daebak” mean?'), 'What does she want to know about 대박?', ['What it means', 'How it’s spelled', 'Who said it'])],
    make: [
      make('mean.m1', 'Jiwoo just said 대박. Ask what it means.', say([['대박이 무슨 뜻이에요?', 'What does daebak mean?'], ['무슨 뜻이에요?', 'What does it mean?']], ['(대박이|대박은|그게|그건|대박)? (무슨 뜻이에요|뭐예요|무슨 말이에요)'], [trap('.*무슨 뜻이야', 'register', 'Fine with a friend. 이에요 with most people.', '무슨 뜻이에요?')]), L('jiwoo', '대박!', 'Awesome!')),
      make('mean.m2', 'There’s something on your plate you don’t recognize. Ask what it is.', say([['이거 뭐예요?', 'What’s this?'], ['이게 뭐예요?', 'What’s this?']], ['(이거|이게|이건|저거|저게|그거|그게) (뭐예요|뭐죠|무슨 음식이에요)'])),
    ],
  },
  {
    id: 'how-say', scene: 'again', can: 'Ask how to say something', form: '한국어로 뭐예요?',
    get: [get('how-say.g1', L('jiwoo', '이거 영어로 뭐예요?', 'What’s this in English?'), 'Jiwoo holds up a spoon. What does she want?', ['The English word for it', 'The Korean word for it', 'A different spoon'])],
    make: [make('how-say.m1', 'You’re holding an umbrella and don’t know the word. Ask.', say([['이거 한국어로 뭐예요?', 'What’s this in Korean?']], ['(이거|이건|이게)? (한국어로|한국말로) (뭐예요|뭐라고 해요|어떻게 말해요)']))],
  },
];
